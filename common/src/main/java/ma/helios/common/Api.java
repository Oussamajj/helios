package ma.helios.common;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

public final class Api {
  private Api() {}

  public static ResponseStatusException error(int code, String message) {
    return new ResponseStatusException(HttpStatus.valueOf(code), message);
  }

  public static void check(boolean valid, int code, String message) {
    if (!valid) throw error(code, message);
  }

  public static String required(Map<String, ?> body, String key, int max) {
    Object value = body.get(key);
    check(value instanceof String, 400, "Champ obligatoire : " + key);
    String result = ((String) value).strip();
    check(!result.isBlank() && result.length() <= max, 400, "Valeur invalide : " + key);
    return result;
  }

  public static String choice(Map<String, ?> body, String key, String... values) {
    String value = required(body, key, 40);
    check(Arrays.asList(values).contains(value), 400, "Option inconnue : " + key);
    return value;
  }

  public static BigDecimal amount(Map<String, ?> body, String key) {
    try {
      var n = new BigDecimal(String.valueOf(body.get(key))).setScale(2, RoundingMode.UNNECESSARY);
      check(
          n.signum() > 0 && n.compareTo(new BigDecimal("999999999.99")) <= 0,
          400,
          "Montant hors limites.");
      return n;
    } catch (NumberFormatException | ArithmeticException ex) {
      throw error(400, "Valeur numérique invalide : " + key);
    }
  }

  public static int quantity(Map<String, ?> body, String key, int min) {
    try {
      int n = Integer.parseInt(String.valueOf(body.get(key)));
      check(n >= min && n <= 1000000, 400, "Quantité hors limites.");
      return n;
    } catch (NumberFormatException ex) {
      throw error(400, "Quantité entière attendue.");
    }
  }

  public static String id() {
    return UUID.randomUUID().toString();
  }

  public static boolean demo() {
    return Boolean.parseBoolean(System.getenv().getOrDefault("HELIOS_DEMO", "false"));
  }
}
