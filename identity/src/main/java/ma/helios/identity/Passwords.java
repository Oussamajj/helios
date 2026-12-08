package ma.helios.identity;

import java.nio.charset.StandardCharsets;
import java.security.*;
import java.util.*;
import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.PBEKeySpec;

final class Passwords {
  static final SecureRandom RANDOM = new SecureRandom();

  static String hash(String value) {
    byte[] salt = new byte[16];
    RANDOM.nextBytes(salt);
    return Base64.getEncoder().encodeToString(salt)
        + "."
        + Base64.getEncoder().encodeToString(derive(value, salt));
  }

  static boolean matches(String value, String hash) {
    String[] parts = hash.split("\\.");
    return MessageDigest.isEqual(
        derive(value, Base64.getDecoder().decode(parts[0])), Base64.getDecoder().decode(parts[1]));
  }

  static String digest(String token) {
    try {
      return HexFormat.of()
          .formatHex(
              MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.UTF_8)));
    } catch (GeneralSecurityException e) {
      throw new IllegalStateException(e);
    }
  }

  private static byte[] derive(String value, byte[] salt) {
    var spec = new PBEKeySpec(value.toCharArray(), salt, 210000, 256);
    try {
      return SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).getEncoded();
    } catch (GeneralSecurityException e) {
      throw new IllegalStateException(e);
    } finally {
      spec.clearPassword();
    }
  }
}
