package ma.helios.common;

import java.util.Map;
import org.springframework.dao.*;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestControllerAdvice
public class Errors {
  @ExceptionHandler(ResponseStatusException.class)
  ResponseEntity<?> status(ResponseStatusException e) {
    return ResponseEntity.status(e.getStatusCode())
        .body(Map.of("error", e.getReason() == null ? "Requête refusée." : e.getReason()));
  }

  @ExceptionHandler({DataIntegrityViolationException.class, CannotAcquireLockException.class})
  ResponseEntity<?> conflict(Exception e) {
    return ResponseEntity.status(409)
        .body(Map.of("error", "Données en conflit. Actualisez puis réessayez."));
  }

  @ExceptionHandler(HttpMessageNotReadableException.class)
  ResponseEntity<?> badJson() {
    return ResponseEntity.badRequest().body(Map.of("error", "Données JSON invalides."));
  }
}
