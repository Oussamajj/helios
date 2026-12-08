package ma.helios.identity;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@EnableScheduling
@SpringBootApplication(scanBasePackages = {"ma.helios.common", "ma.helios.identity"})
public class IdentityApp {
  public static void main(String[] args) {
    SpringApplication.run(IdentityApp.class, args);
  }
}
