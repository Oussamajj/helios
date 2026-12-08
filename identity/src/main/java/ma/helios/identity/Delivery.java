package ma.helios.identity;

import static ma.helios.common.Api.*;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.net.URI;
import java.net.http.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

@RestController
public class Delivery {
  private final JdbcTemplate db;
  private final ObjectMapper json;
  private final HttpClient http =
      HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(3)).build();

  public Delivery(JdbcTemplate db, ObjectMapper json) {
    this.db = db;
    this.json = json;
  }

  @PostMapping("/internal/notify")
  public Map<String, Boolean> deliver(
      @RequestHeader(value = "X-Delivery-Key", defaultValue = "") String key,
      @RequestBody Map<String, Object> b)
      throws Exception {
    String secret = System.getenv("DELIVERY_SECRET"), url = System.getenv("SMS_WEBHOOK_URL");
    check(
        secret != null
            && secret.length() >= 20
            && MessageDigest.isEqual(
                secret.getBytes(StandardCharsets.UTF_8), key.getBytes(StandardCharsets.UTF_8)),
        403,
        "Accès refusé.");
    check(url != null && !url.isBlank(), 503, "Passerelle SMS absente.");
    String target = required(b, "target", 60),
        msg = required(b, "message", 600),
        event = required(b, "event", 80);
    List<String> phones =
        target.equals("@ADMIN")
            ? db.queryForList(
                "select phone from members where enabled and role='ADMIN'", String.class)
            : db.queryForList(
                "select phone from members where enabled and id=?", String.class, target);
    for (String p : phones) {
      var req =
          HttpRequest.newBuilder(URI.create(url))
              .timeout(Duration.ofSeconds(5))
              .header("Content-Type", "application/json")
              .header(
                  "Authorization", "Bearer " + System.getenv().getOrDefault("WEBHOOK_TOKEN", ""))
              .header("Idempotency-Key", event + "-" + p)
              .POST(
                  HttpRequest.BodyPublishers.ofString(
                      json.writeValueAsString(Map.of("to", p, "message", msg))))
              .build();
      check(
          http.send(req, HttpResponse.BodyHandlers.discarding()).statusCode() / 100 == 2,
          503,
          "Remise du SMS en attente.");
    }
    return Map.of("ok", true);
  }
}
