package ma.helios.inventory;

import static ma.helios.common.Api.*;

import jakarta.servlet.http.HttpServletRequest;
import java.util.*;
import ma.helios.common.*;
import org.springframework.boot.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/stock")
public class Inventory implements ApplicationRunner {
  private final JdbcTemplate db;
  private final Remote remote;

  public Inventory(JdbcTemplate db, Remote remote) {
    this.db = db;
    this.remote = remote;
  }

  @Override
  @Transactional
  public void run(ApplicationArguments args) {
    if (!demo() || db.queryForObject("select count(*) from parts", Integer.class) > 0) return;
    Object[][] items = {
      {"module", "PV-550", "Module monocristallin 550 Wc", "module", 48, 12},
      {"inverter", "OND-10K", "Onduleur triphasé 10 kW", "unité", 3, 4},
      {"cable", "CAB-6", "Câble solaire 6 mm²", "mètre", 650, 100},
      {"plug", "MC4-D", "Connecteurs MC4", "paire", 82, 20},
      {"rail", "FIX-220", "Rail aluminium 2,20 m", "barre", 60, 16},
      {"fuse", "DC-15A", "Fusible photovoltaïque 15 A", "unité", 8, 10}
    };
    for (Object[] item : items) db.update("insert into parts values(?,?,?,?,?,?)", item);
    db.update(
        "insert into"
            + " orders(id,project_id,project_title,part_id,qty,member_id,member_name,status,request_key)"
            + " values('demo-order','pv-101','Résidence Al Manar','plug',8,'tech2','Omar"
            + " Idrissi','PENDING','demo-installation')");
  }

  @GetMapping
  public Object list(HttpServletRequest req) {
    Member a = remote.actor(req);
    check(!a.is("CLIENT"), 403, "Accès réservé aux opérations.");
    String sql =
        "select o.*,p.name as part_name,p.unit from orders o join parts p on p.id=o.part_id ";
    var orders =
        a.is("ADMIN")
            ? db.queryForList(sql + "order by o.created_at desc")
            : db.queryForList(sql + "where o.member_id=? order by o.created_at desc", a.id());
    return Map.of("parts", db.queryForList("select * from parts order by name"), "orders", orders);
  }

  @PostMapping("/parts")
  public Object create(@RequestBody Map<String, Object> b, HttpServletRequest req) {
    remote.actor(req).require("ADMIN");
    String id = id();
    db.update(
        "insert into parts values(?,?,?,?,?,?)",
        id,
        required(b, "sku", 40),
        required(b, "name", 140),
        required(b, "unit", 40),
        quantity(b, "on_hand", 0),
        quantity(b, "threshold_qty", 0));
    return Map.of("id", id);
  }

  @PostMapping("/parts/{id}/restock")
  public Object restock(
      @PathVariable String id, @RequestBody Map<String, Object> b, HttpServletRequest req) {
    remote.actor(req).require("ADMIN");
    check(
        db.update("update parts set on_hand=on_hand+? where id=?", quantity(b, "qty", 1), id) == 1,
        404,
        "Pièce introuvable.");
    return Map.of("ok", true);
  }

  @PostMapping("/orders")
  @Transactional
  public Object order(@RequestBody Map<String, Object> b, HttpServletRequest req) {
    Member a = remote.actor(req);
    check(a.is("TECH") || a.is("MANAGER"), 403, "Action réservée aux équipes terrain.");
    String project = required(b, "project_id", 60),
        part = required(b, "part_id", 60),
        key = required(b, "request_key", 60);
    check(project.matches("[a-zA-Z0-9-]+"), 400, "Référence du dossier invalide.");
    var old =
        db.queryForList("select id from orders where member_id=? and request_key=?", a.id(), key);
    if (!old.isEmpty()) return old.get(0);
    var p = remote.get(Remote.PROJECTS + "/api/projects/" + project, req, Map.class);
    check(
        Set.of("PLANNED", "IN_PROGRESS").contains(p.get("state")),
        409,
        "La commande nécessite une mission planifiée ou en cours.");
    check(
        db.queryForObject("select count(*) from parts where id=?", Integer.class, part) > 0,
        404,
        "Pièce inconnue.");
    String id = id();
    db.update(
        "insert into"
            + " orders(id,project_id,project_title,part_id,qty,member_id,member_name,status,request_key)"
            + " values(?,?,?,?,?,?,?,'PENDING',?)",
        id,
        project,
        p.get("title"),
        part,
        quantity(b, "qty", 1),
        a.id(),
        a.name(),
        key);
    return Map.of("id", id);
  }

  @PostMapping("/orders/{id}/{decision}")
  @Transactional
  public Object decide(
      @PathVariable String id, @PathVariable String decision, HttpServletRequest req) {
    remote.actor(req).require("ADMIN");
    check(Set.of("approve", "reject").contains(decision), 400, "Décision inconnue.");
    var rows = db.queryForList("select * from orders where id=? for update", id);
    check(!rows.isEmpty(), 404, "Commande inconnue.");
    var o = rows.get(0);
    String status = decision.equals("approve") ? "ISSUED" : "REJECTED";
    if (status.equals(o.get("status"))) return Map.of("status", status);
    check(o.get("status").equals("PENDING"), 409, "Cette commande a déjà été traitée.");
    if (decision.equals("approve"))
      check(
          db.update(
                  "update parts set on_hand=on_hand-? where id=? and on_hand>=?",
                  o.get("qty"),
                  o.get("part_id"),
                  o.get("qty"))
              == 1,
          409,
          "Stock insuffisant. Réapprovisionnez la pièce.");
    db.update("update orders set status=? where id=?", status, id);
    return Map.of("status", status);
  }
}
