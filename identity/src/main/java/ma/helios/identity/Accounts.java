package ma.helios.identity;

import static ma.helios.common.Api.*;

import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.*;
import java.net.URI;
import java.net.http.*;
import java.time.Duration;
import java.util.*;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.http.ResponseCookie;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api")
public class Accounts implements ApplicationRunner {
  private final JdbcTemplate db;
  private final ObjectMapper json;
  private static final String PUBLIC = "id,name,role,phone,enabled";

  public Accounts(JdbcTemplate db, ObjectMapper json) {
    this.db = db;
    this.json = json;
  }

  @Override
  @Transactional
  public void run(ApplicationArguments args) {
    if (db.queryForObject("select count(*) from members", Integer.class) > 0) return;
    if (demo()) {
      String[][] users = {
        {"admin", "Lina Mansouri", "ADMIN"},
        {"manager", "Yassine El Amrani", "MANAGER"},
        {"tech", "Sara Alaoui", "TECH"},
        {"client", "Amine Benali", "CLIENT"},
        {"tech2", "Omar Idrissi", "TECH"},
        {"client2", "Salma Berrada", "CLIENT"}
      };
      String hash = Passwords.hash("Helios-Demo-2026");
      for (int i = 0; i < users.length; i++)
        insert(users[i][0], users[i][1], "+21260000000" + (i + 1), users[i][2], hash);
    } else {
      String phone = System.getenv("ADMIN_PHONE"), password = System.getenv("ADMIN_PASSWORD");
      if (phone == null || password == null || password.length() < 10)
        throw new IllegalStateException(
            "Premier démarrage : définir ADMIN_PHONE et ADMIN_PASSWORD (10 caractères minimum).");
      insert("admin", "Administration", phone(phone), "ADMIN", Passwords.hash(password));
    }
  }

  private void insert(String id, String name, String phone, String role, String hash) {
    db.update(
        "insert into members(id,name,phone,role,password_hash) values(?,?,?,?,?)",
        id,
        name,
        phone,
        role,
        hash);
  }

  private String phone(String value) {
    String p = value.replaceAll("[ ()-]", "");
    if (p.matches("0[0-9]{9}")) p = "+212" + p.substring(1);
    check(
        p.matches("\\+[1-9][0-9]{7,14}"),
        400,
        "Saisissez un numéro au format international ou marocain.");
    return p;
  }

  private String password(Map<String, Object> b) {
    String p = required(b, "password", 150);
    check(p.length() >= 10, 400, "Le mot de passe doit contenir au moins 10 caractères.");
    return p;
  }

  private String token(HttpServletRequest req) {
    if (req.getCookies() != null)
      for (var c : req.getCookies()) if (c.getName().equals("helios_session")) return c.getValue();
    return "";
  }

  private void cookie(HttpServletResponse res, String value, long seconds) {
    res.addHeader(
        "Set-Cookie",
        ResponseCookie.from("helios_session", value)
            .httpOnly(true)
            .secure(Boolean.parseBoolean(System.getenv("COOKIE_SECURE")))
            .sameSite("Strict")
            .path("/")
            .maxAge(seconds)
            .build()
            .toString());
  }

  private Map<String, Object> session(String id, HttpServletResponse res) {
    byte[] random = new byte[32];
    Passwords.RANDOM.nextBytes(random);
    String token = Base64.getUrlEncoder().withoutPadding().encodeToString(random);
    db.update("delete from sessions where expires<?", System.currentTimeMillis());
    db.update(
        "insert into sessions values(?,?,?)",
        Passwords.digest(token),
        id,
        System.currentTimeMillis() + 43200000);
    cookie(res, token, 43200);
    return db.queryForMap("select " + PUBLIC + " from members where id=?", id);
  }

  @GetMapping("/auth/config")
  public Object config() {
    return Map.of("demo", demo());
  }

  @GetMapping("/auth/me")
  public Map<String, Object> me(HttpServletRequest req) {
    var rows =
        db.queryForList(
            "select "
                + PUBLIC
                + " from members where enabled and id in (select member_id from sessions where"
                + " token=? and expires>?)",
            Passwords.digest(token(req)),
            System.currentTimeMillis());
    check(!rows.isEmpty(), 401, "Connectez-vous pour continuer.");
    return rows.get(0);
  }

  @PostMapping("/auth/login")
  @Transactional(noRollbackFor = ResponseStatusException.class)
  public Object login(@RequestBody Map<String, Object> b, HttpServletResponse res) {
    String p = phone(required(b, "phone", 35)), pass = required(b, "password", 150);
    var rows = db.queryForList("select * from members where phone=? and enabled for update", p);
    check(!rows.isEmpty(), 401, "Identifiants incorrects.");
    var u = rows.get(0);
    check(
        (long) u.get("locked_until") <= System.currentTimeMillis(),
        429,
        "Réessayez dans dix minutes.");
    if (!Passwords.matches(pass, (String) u.get("password_hash"))) {
      int fails = ((int) u.get("failures")) + 1;
      db.update(
          "update members set failures=?,locked_until=? where id=?",
          fails % 6,
          fails >= 6 ? System.currentTimeMillis() + 600000 : 0,
          u.get("id"));
      throw error(401, "Identifiants incorrects.");
    }
    db.update("update members set failures=0,locked_until=0 where id=?", u.get("id"));
    return session((String) u.get("id"), res);
  }

  @PostMapping("/auth/logout")
  public Object logout(HttpServletRequest req, HttpServletResponse res) {
    db.update("delete from sessions where token=?", Passwords.digest(token(req)));
    cookie(res, "", 0);
    return Map.of("ok", true);
  }

  @PostMapping("/auth/register")
  @Transactional
  public Object register(@RequestBody Map<String, Object> b) {
    String name = required(b, "name", 100), p = phone(required(b, "phone", 35)), pass = password(b);
    check(
        db.queryForObject("select count(*) from members where phone=?", Integer.class, p) == 0,
        409,
        "Numéro déjà inscrit.");
    long now = System.currentTimeMillis();
    check(
        db.queryForObject(
                "select count(*) from challenges where phone=? and expires>?",
                Integer.class,
                p,
                now + 540000)
            == 0,
        429,
        "Attendez une minute avant de demander un autre code.");
    db.update("delete from challenges where phone=? or expires<?", p, now);
    String id = id(), code = String.format(Locale.ROOT, "%06d", Passwords.RANDOM.nextInt(1000000));
    db.update(
        "insert into challenges(id,phone,name,password_hash,code_hash,expires) values(?,?,?,?,?,?)",
        id,
        p,
        name,
        Passwords.hash(pass),
        Passwords.hash(code),
        now + 600000);
    if (demo()) return Map.of("challenge", id, "demoCode", code);
    String url = System.getenv("SMS_WEBHOOK_URL");
    check(url != null && !url.isBlank(), 503, "La passerelle SMS doit être configurée.");
    try {
      var request =
          HttpRequest.newBuilder(URI.create(url))
              .timeout(Duration.ofSeconds(6))
              .header("Content-Type", "application/json")
              .header(
                  "Authorization", "Bearer " + System.getenv().getOrDefault("WEBHOOK_TOKEN", ""))
              .POST(
                  HttpRequest.BodyPublishers.ofString(
                      json.writeValueAsString(
                          Map.of("to", p, "message", "Votre code Hélios : " + code))))
              .build();
      int status =
          HttpClient.newHttpClient()
              .send(request, HttpResponse.BodyHandlers.discarding())
              .statusCode();
      check(status / 100 == 2, 503, "Échec de remise du SMS.");
    } catch (java.io.IOException ex) {
      throw error(503, "Passerelle SMS indisponible.");
    } catch (InterruptedException ex) {
      Thread.currentThread().interrupt();
      throw error(503, "Remise interrompue.");
    }
    return Map.of("challenge", id);
  }

  @PostMapping("/auth/verify")
  @Transactional(noRollbackFor = ResponseStatusException.class)
  public Object verify(@RequestBody Map<String, Object> b, HttpServletResponse res) {
    String id = required(b, "challenge", 60), code = required(b, "code", 6);
    var rows = db.queryForList("select * from challenges where id=? for update", id);
    check(!rows.isEmpty(), 400, "Code expiré.");
    var c = rows.get(0);
    check(
        (long) c.get("expires") > System.currentTimeMillis() && (int) c.get("attempts") < 5,
        400,
        "Code expiré. Renouvelez l’inscription.");
    db.update("update challenges set attempts=attempts+1 where id=?", id);
    check(Passwords.matches(code, (String) c.get("code_hash")), 400, "Code incorrect.");
    String member = id();
    insert(
        member,
        (String) c.get("name"),
        (String) c.get("phone"),
        "CLIENT",
        (String) c.get("password_hash"));
    db.update("delete from challenges where id=?", id);
    return session(member, res);
  }

  private void staff(HttpServletRequest req, boolean admin) {
    String role = (String) me(req).get("role");
    check(
        role.equals("ADMIN") || (!admin && role.equals("MANAGER")),
        403,
        "Accès réservé à l’équipe de gestion.");
  }

  @GetMapping("/team")
  public Object team(HttpServletRequest req) {
    var viewer = me(req);
    if (viewer.get("role").equals("MANAGER"))
      return db.queryForList(
          "select "
              + PUBLIC
              + " from members where enabled and (role='TECH' or id=?) order by name",
          viewer.get("id"));
    check(viewer.get("role").equals("ADMIN"), 403, "Annuaire réservé à la gestion.");
    return db.queryForList("select " + PUBLIC + " from members order by name");
  }

  @GetMapping("/team/{id}")
  public Object member(@PathVariable String id, HttpServletRequest req) {
    staff(req, false);
    var rows = db.queryForList("select " + PUBLIC + " from members where id=? and enabled", id);
    check(!rows.isEmpty(), 404, "Compte actif introuvable.");
    if (me(req).get("role").equals("MANAGER"))
      check(
          rows.get(0).get("role").equals("TECH") || rows.get(0).get("id").equals(me(req).get("id")),
          404,
          "Contact introuvable.");
    return rows.get(0);
  }

  @PostMapping("/team")
  public Object createMember(@RequestBody Map<String, Object> b, HttpServletRequest req) {
    staff(req, true);
    String id = id();
    insert(
        id,
        required(b, "name", 100),
        phone(required(b, "phone", 35)),
        choice(b, "role", "ADMIN", "CLIENT", "TECH", "MANAGER"),
        Passwords.hash(password(b)));
    return Map.of("id", id);
  }

  @PatchMapping("/team/{id}")
  @Transactional
  public Object editMember(
      @PathVariable String id, @RequestBody Map<String, Object> b, HttpServletRequest req) {
    staff(req, true);
    check(b.get("enabled") instanceof Boolean, 400, "État du compte obligatoire.");
    boolean enabled = (boolean) b.get("enabled");
    check(enabled || !me(req).get("id").equals(id), 409, "Votre propre compte doit rester actif.");
    check(
        db.update(
                "update members set enabled=?, name=? where id=?",
                enabled,
                required(b, "name", 100),
                id)
            == 1,
        404,
        "Compte introuvable.");
    if (!enabled) db.update("delete from sessions where member_id=?", id);
    return Map.of("ok", true);
  }
}
