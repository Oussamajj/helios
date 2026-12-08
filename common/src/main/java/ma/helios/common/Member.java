package ma.helios.common;

import static ma.helios.common.Api.*;

public record Member(String id, String name, String role) {
  public boolean is(String expected) {
    return expected.equals(role);
  }

  public void require(String expected) {
    check(is(expected), 403, "Action réservée à un autre rôle.");
  }
}
