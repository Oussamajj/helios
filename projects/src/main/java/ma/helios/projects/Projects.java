package ma.helios.projects;

import static ma.helios.common.Api.*;

import jakarta.servlet.http.HttpServletRequest;
import java.math.*;
import java.sql.Timestamp;
import java.time.*;
import java.time.format.DateTimeParseException;
import java.util.*;
import ma.helios.common.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class Projects {
  private final JdbcTemplate db;
  private final Remote remote;

  public Projects(JdbcTemplate db, Remote remote) {
    this.db = db;
    this.remote = remote;
  }

  private List<Map<String, Object>> crew(String id) {
    return db.queryForList("select member_id,name from crew where project_id=? order by name", id);
  }

  private Map<String, Object> find(String id, Member actor, boolean lock) {
    var rows =
        db.queryForList("select * from dossiers where id=?" + (lock ? " for update" : ""), id);
    check(!rows.isEmpty(), 404, "Dossier introuvable.");
    var p = rows.get(0);
    boolean visible =
        switch (actor.role()) {
          case "ADMIN" -> true;
          case "CLIENT" -> actor.id().equals(p.get("client_id"));
          case "MANAGER" -> actor.id().equals(p.get("manager_id"));
          case "TECH" -> crew(id).stream().anyMatch(c -> actor.id().equals(c.get("member_id")));
          default -> false;
        };
    check(visible, 404, "Dossier introuvable.");
    return p;
  }

  @GetMapping("/projects")
  public Object list(HttpServletRequest req) {
    Member a = remote.actor(req);
    String sql = "select * from dossiers ";
    String filter =
        switch (a.role()) {
          case "CLIENT" -> "where client_id=?";
          case "MANAGER" -> "where manager_id=?";
          case "TECH" -> "where id in(select project_id from crew where member_id=?)";
          default -> "where ?='ADMIN'";
        };
    var rows =
        db.queryForList(
            sql + filter + " order by updated_at desc,seq desc", a.is("ADMIN") ? "ADMIN" : a.id());
    if (a.is("TECH")) for (var p : rows) redactFinancials(p);
    return rows;
  }

  private void redactFinancials(Map<String, Object> p) {
    p.remove("total");
    p.remove("paid");
  }

  @GetMapping("/projects/{id}")
  public Object detail(@PathVariable String id, HttpServletRequest req) {
    Member actor = remote.actor(req);
    var p = find(id, actor, false);
    p.put("crew", crew(id));
    p.put(
        "events",
        db.queryForList(
            "select * from events where project_id=? order by at_time desc,id desc", id));
    if (actor.is("TECH")) {
      redactFinancials(p);
      p.put(
          "events",
          db.queryForList(
              "select id,project_id,title,case when title like 'Virement%' then '' else note end as"
                  + " note,actor,at_time from events where project_id=? order by at_time desc,id"
                  + " desc",
              id));
      p.put("payments", List.of());
    } else
      p.put(
          "payments",
          db.queryForList("select * from payments where project_id=? order by at_time desc", id));
    return p;
  }

  @PostMapping("/projects")
  @Transactional
  public Object create(@RequestBody Map<String, Object> b, HttpServletRequest req) {
    Member a = remote.actor(req), client = a;
    if (!a.is("CLIENT")) {
      a.require("ADMIN");
      client = remote.member(required(b, "client_id", 60), req);
      client.require("CLIENT");
    }
    String kind = choice(b, "kind", "INSTALLATION", "MAINTENANCE"), id = id();
    db.update(
        "insert into dossiers(id,title,kind,client_id,client_name,city,address,description,power)"
            + " values(?,?,?,?,?,?,?,?,?)",
        id,
        required(b, "title", 140),
        kind,
        client.id(),
        client.name(),
        required(b, "city", 80),
        required(b, "address", 220),
        required(b, "description", 1800),
        kind.equals("INSTALLATION") ? amount(b, "power") : null);
    record(id, a, "Demande enregistrée", "");
    return Map.of("id", id);
  }

  private void record(String id, Member a, String title, String note) {
    db.update(
        "insert into events(project_id,title,note,actor) values(?,?,?,?)",
        id,
        title,
        note,
        a.name());
    var p = db.queryForMap("select client_id,manager_id from dossiers where id=?", id);
    var targets = new LinkedHashSet<String>();
    targets.add("@ADMIN");
    targets.add((String) p.get("client_id"));
    targets.add((String) p.get("manager_id"));
    for (var c : crew(id)) targets.add((String) c.get("member_id"));
    targets.remove(null);
    targets.remove(a.id());
    if (a.is("ADMIN")) targets.remove("@ADMIN");
    for (String t : targets)
      db.update("insert into notices(project_id,target,title) values(?,?,?)", id, t, title);
  }

  private void state(Map<String, Object> p, String... accepted) {
    check(
        Arrays.asList(accepted).contains(p.get("state")),
        409,
        "Cette action ne correspond plus à l’étape du dossier.");
  }

  private static boolean install(Map<String, Object> p) {
    return "INSTALLATION".equals(p.get("kind"));
  }

  private void setManager(String id, Map<String, Object> b, HttpServletRequest req) {
    Member m = remote.member(required(b, "manager_id", 60), req);
    m.require("MANAGER");
    db.update("update dossiers set manager_id=?,manager_name=? where id=?", m.id(), m.name(), id);
  }

  private String schedule(
      String id, Map<String, Object> b, Map<String, Object> p, HttpServletRequest req) {
    String note = "";
    if (!install(p)) {
      note = required(b, "study", 1800);
      db.update("update dossiers set study=?,total=? where id=?", note, amount(b, "total"), id);
    }
    LocalDateTime slot;
    try {
      slot = LocalDateTime.parse(required(b, "scheduled_at", 30));
    } catch (DateTimeParseException e) {
      throw error(400, "Date invalide.");
    }
    check(
        slot.isAfter(LocalDateTime.now())
            && slot.getMinute() == 0
            && slot.getSecond() == 0
            && slot.getNano() == 0,
        400,
        "Choisissez un créneau futur à une heure ronde.");
    check(b.get("crew") instanceof List<?>, 400, "Sélectionnez au moins un technicien.");
    var ids = (List<?>) b.get("crew");
    check(!ids.isEmpty() && ids.size() <= 12, 400, "Sélectionnez entre 1 et 12 techniciens.");
    db.update("delete from bookings where project_id=?", id);
    db.update("delete from crew where project_id=?", id);
    for (Object key : new LinkedHashSet<>(ids)) {
      Member t = remote.member(String.valueOf(key), req);
      t.require("TECH");
      check(
          db.queryForObject(
                  "select count(*) from bookings where member_id=? and slot=?",
                  Integer.class,
                  t.id(),
                  Timestamp.valueOf(slot))
              == 0,
          409,
          t.name() + " a déjà une mission à cette heure.");
      db.update("insert into bookings values(?,?,?)", t.id(), Timestamp.valueOf(slot), id);
      db.update("insert into crew values(?,?,?)", id, t.id(), t.name());
    }
    db.update("update dossiers set scheduled_at=? where id=?", Timestamp.valueOf(slot), id);
    return slot.toString().replace('T', ' ') + " · " + note;
  }

  private BigDecimal paymentAmount(Map<String, Object> p, boolean deposit) {
    BigDecimal total = (BigDecimal) p.get("total");
    return deposit
        ? total.multiply(new BigDecimal("0.20")).setScale(2, RoundingMode.HALF_UP)
        : total.subtract((BigDecimal) p.get("paid"));
  }

  @PostMapping("/projects/{id}/actions/{action}")
  @Transactional
  public Object action(
      @PathVariable String id,
      @PathVariable String action,
      @RequestBody Map<String, Object> b,
      HttpServletRequest req) {
    Member a = remote.actor(req);
    var p = find(id, a, true);
    String current = (String) p.get("state"), next, title, note = "";
    check(
        quantity(b, "revision", 0) == (int) p.get("revision"),
        409,
        "Le dossier a changé. Rechargez sa fiche.");
    switch (action) {
      case "assign" -> {
        a.require("ADMIN");
        check(!Set.of("CLOSED", "DECLINED").contains(current), 409, "Dossier clos.");
        setManager(id, b, req);
        next = current.equals("NEW") ? "ASSIGNED" : current;
        title = "Chef de projet affecté";
      }
      case "quote" -> {
        a.require("MANAGER");
        state(p, "ASSIGNED");
        check(install(p), 409, "Ce dossier relève de la maintenance.");
        note = required(b, "study", 1800);
        BigDecimal quote = amount(b, "total");
        check(
            quote.compareTo(new BigDecimal("0.05")) >= 0,
            400,
            "Devis trop faible pour calculer un acompte.");
        db.update("update dossiers set study=?,total=? where id=?", note, quote, id);
        next = "QUOTE_SENT";
        title = "Devis transmis";
      }
      case "accept", "decline" -> {
        a.require("CLIENT");
        state(p, "QUOTE_SENT");
        boolean accept = action.equals("accept");
        next = accept ? "DEPOSIT_DUE" : "DECLINED";
        title = accept ? "Devis accepté" : "Devis refusé";
      }
      case "pay" -> {
        a.require("CLIENT");
        state(p, "DEPOSIT_DUE", "BALANCE_DUE");
        boolean deposit = current.equals("DEPOSIT_DUE");
        note = required(b, "reference", 100);
        db.update(
            "insert into payments(id,project_id,nature,amount,reference_no,status)"
                + " values(?,?,?,?,?,'PENDING')",
            id(),
            id,
            deposit ? "DEPOSIT" : "BALANCE",
            paymentAmount(p, deposit),
            note);
        next = deposit ? "DEPOSIT_REVIEW" : "BALANCE_REVIEW";
        title = "Virement déclaré";
      }
      case "confirm", "rejectPayment" -> {
        a.require("ADMIN");
        state(p, "DEPOSIT_REVIEW", "BALANCE_REVIEW");
        boolean deposit = current.equals("DEPOSIT_REVIEW"), ok = action.equals("confirm");
        if (!ok) note = required(b, "note", 1800);
        int n =
            db.update(
                "update payments set status=? where project_id=? and status='PENDING'",
                ok ? "CONFIRMED" : "REJECTED",
                id);
        check(n == 1, 409, "Règlement déjà traité.");
        if (ok)
          db.update("update dossiers set paid=paid+? where id=?", paymentAmount(p, deposit), id);
        next = ok ? (deposit ? "TO_PLAN" : "CLOSED") : (deposit ? "DEPOSIT_DUE" : "BALANCE_DUE");
        title =
            ok
                ? (deposit ? "Acompte confirmé" : "Paiement confirmé · dossier clôturé")
                : "Virement à corriger";
      }
      case "plan" -> {
        a.require("MANAGER");
        if (install(p)) state(p, "TO_PLAN", "PLANNED");
        else state(p, "ASSIGNED", "REVISIT", "PLANNED");
        note = schedule(id, b, p, req);
        next = "PLANNED";
        title = "Intervention planifiée";
      }
      case "start" -> {
        a.require("TECH");
        state(p, "PLANNED");
        next = "IN_PROGRESS";
        title = "Travaux démarrés";
      }
      case "finish" -> {
        a.require("TECH");
        state(p, "IN_PROGRESS");
        note = required(b, "note", 1800);
        next = install(p) ? "CHECKING" : "FEEDBACK";
        title = "Compte rendu déposé";
        db.update("delete from bookings where project_id=?", id);
      }
      case "correct", "validate" -> {
        a.require("MANAGER");
        state(p, "CHECKING");
        boolean ok = action.equals("validate");
        next = ok ? "RECEPTION" : "IN_PROGRESS";
        title = ok ? "Travaux vérifiés" : "Corrections demandées";
        if (!ok) note = required(b, "note", 1800);
      }
      case "receive" -> {
        a.require("CLIENT");
        state(p, "RECEPTION");
        next = "BALANCE_DUE";
        title = "Réception des travaux validée";
      }
      case "satisfied", "revisit" -> {
        a.require("CLIENT");
        state(p, "FEEDBACK");
        boolean ok = action.equals("satisfied");
        next = ok ? "BALANCE_DUE" : "REVISIT";
        title = ok ? "Intervention acceptée" : "Nouvelle intervention demandée";
        if (!ok) note = required(b, "note", 1800);
      }
      default -> throw error(404, "Action inconnue.");
    }
    db.update(
        "update dossiers set state=?,updated_at=current_timestamp,revision=revision+1 where id=?",
        next,
        id);
    record(id, a, title, note);
    return Map.of("state", next);
  }

  @GetMapping("/notifications")
  public Object notifications(HttpServletRequest req) {
    Member a = remote.actor(req);
    return db.queryForList(
        "select n.*,p.title as project_title,exists(select 1 from notice_reads r where"
            + " r.notice_id=n.id and r.member_id=?) as seen from notices n join dossiers p on"
            + " p.id=n.project_id where (n.target=? or n.target=?) and (p.manager_id=? or"
            + " p.client_id=? or ?='ADMIN' or exists(select 1 from crew c where c.project_id=p.id"
            + " and c.member_id=?)) order by n.id desc limit 150",
        a.id(),
        a.id(),
        "@" + a.role(),
        a.id(),
        a.id(),
        a.role(),
        a.id());
  }

  @PostMapping("/notifications/{id}/read")
  public Object read(@PathVariable long id, HttpServletRequest req) {
    Member a = remote.actor(req);
    check(
        db.queryForObject(
                "select count(*) from notices where id=? and target in (?,?)",
                Integer.class,
                id,
                a.id(),
                "@" + a.role())
            == 1,
        404,
        "Notification introuvable.");
    db.update("merge into notice_reads key(notice_id,member_id) values(?,?)", id, a.id());
    return Map.of("ok", true);
  }
}
