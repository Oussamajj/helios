package ma.helios.projects;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.net.URI;
import java.net.http.*;
import java.time.Duration;
import java.util.Map;
import ma.helios.common.Remote;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class NotificationRelay {
  private final JdbcTemplate db;
  private final ObjectMapper json;
  private final HttpClient http =
      HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(3)).build();

  public NotificationRelay(JdbcTemplate db, ObjectMapper json) {
    this.db = db;
    this.json = json;
  }

  @Scheduled(fixedDelay = 30000, initialDelay = 15000)
  public void dispatch() {
    String secret = System.getenv("DELIVERY_SECRET");
    if (secret == null || secret.isBlank() || System.getenv("SMS_WEBHOOK_URL") == null) return;
    var pending =
        db.queryForList(
            "select n.id,n.target,n.title,p.title as site from notices n join dossiers p on"
                + " p.id=n.project_id where not n.delivered order by n.id limit 30");
    for (var n : pending) {
      try {
        String body =
            json.writeValueAsString(
                Map.of(
                    "target",
                    n.get("target"),
                    "event",
                    "notice-" + n.get("id"),
                    "message",
                    "Hélios · " + n.get("site") + " · " + n.get("title")));
        var request =
            HttpRequest.newBuilder(URI.create(Remote.IDENTITY + "/internal/notify"))
                .timeout(Duration.ofSeconds(12))
                .header("Content-Type", "application/json")
                .header("X-Delivery-Key", secret)
                .POST(HttpRequest.BodyPublishers.ofString(body))
                .build();
        if (http.send(request, HttpResponse.BodyHandlers.discarding()).statusCode() / 100 == 2)
          db.update("update notices set delivered=true where id=?", n.get("id"));
      } catch (InterruptedException e) {
        Thread.currentThread().interrupt();
        return;
      } catch (java.io.IOException e) {
        return;
      }
    }
  }
}
