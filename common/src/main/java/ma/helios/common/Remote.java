package ma.helios.common;

import static ma.helios.common.Api.*;

import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.HttpServletRequest;
import java.net.URI;
import java.net.http.*;
import java.time.Duration;
import org.springframework.stereotype.Component;

@Component
public class Remote {
  private final ObjectMapper json;
  private final HttpClient http =
      HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(3)).build();
  public static final String IDENTITY =
      System.getenv().getOrDefault("IDENTITY_URL", "http://127.0.0.1:8371");
  public static final String INVENTORY =
      System.getenv().getOrDefault("INVENTORY_URL", "http://127.0.0.1:8372");
  public static final String PROJECTS =
      System.getenv().getOrDefault("PROJECTS_URL", "http://127.0.0.1:8370");

  public Remote(ObjectMapper json) {
    this.json = json;
  }

  public HttpResponse<byte[]> call(String url, String method, byte[] body, HttpServletRequest req) {
    var builder =
        HttpRequest.newBuilder(URI.create(url))
            .timeout(Duration.ofSeconds(12))
            .header("Content-Type", "application/json");
    String cookie = req.getHeader("Cookie");
    if (cookie != null) builder.header("Cookie", cookie);
    try {
      return http.send(
          builder.method(method, HttpRequest.BodyPublishers.ofByteArray(body)).build(),
          HttpResponse.BodyHandlers.ofByteArray());
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
      throw error(503, "Service interrompu.");
    } catch (java.io.IOException e) {
      throw error(503, "Service temporairement indisponible.");
    }
  }

  public <T> T get(String url, HttpServletRequest req, Class<T> type) {
    var res = call(url, "GET", new byte[0], req);
    if (res.statusCode() != 200)
      throw error(
          res.statusCode(),
          switch (res.statusCode()) {
            case 401 -> "Votre session a expiré.";
            case 403 -> "Accès refusé.";
            case 404 -> "Élément introuvable.";
            default -> "Service distant indisponible.";
          });
    try {
      return json.readValue(res.body(), type);
    } catch (java.io.IOException e) {
      throw error(502, "Réponse de service illisible.");
    }
  }

  public Member actor(HttpServletRequest req) {
    return get(IDENTITY + "/api/auth/me", req, Member.class);
  }

  public Member member(String id, HttpServletRequest req) {
    check(id.matches("[a-zA-Z0-9-]{1,60}"), 400, "Identifiant inconnu.");
    return get(IDENTITY + "/api/team/" + id, req, Member.class);
  }
}
