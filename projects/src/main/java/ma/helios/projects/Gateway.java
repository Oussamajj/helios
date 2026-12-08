package ma.helios.projects;

import static ma.helios.common.Api.*;

import jakarta.servlet.http.*;
import java.io.IOException;
import ma.helios.common.Remote;
import org.springframework.web.bind.annotation.*;

@RestController
public class Gateway {
  private final Remote remote;

  public Gateway(Remote remote) {
    this.remote = remote;
  }

  @RequestMapping({"/api/auth/**", "/api/team", "/api/team/**", "/api/stock", "/api/stock/**"})
  public void proxy(HttpServletRequest req, HttpServletResponse res) throws IOException {
    String path = req.getRequestURI();
    String base = path.startsWith("/api/stock") ? Remote.INVENTORY : Remote.IDENTITY;
    byte[] body = req.getInputStream().readNBytes(65537);
    check(body.length <= 65536, 413, "Requête trop volumineuse.");
    var answer = remote.call(base + path, req.getMethod(), body, req);
    res.setStatus(answer.statusCode());
    res.setContentType("application/json");
    res.setHeader("Cache-Control", "no-store");
    for (String cookie : answer.headers().allValues("set-cookie"))
      res.addHeader("Set-Cookie", cookie);
    res.getOutputStream().write(answer.body());
  }

  @GetMapping("/api/health")
  public Object health() {
    return java.util.Map.of("service", "projects", "status", "UP");
  }
}
