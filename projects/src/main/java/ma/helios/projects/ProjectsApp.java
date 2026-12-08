package ma.helios.projects;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@EnableScheduling
@SpringBootApplication(scanBasePackages = {"ma.helios.common", "ma.helios.projects"})
public class ProjectsApp {
  public static void main(String[] args) {
    SpringApplication.run(ProjectsApp.class, args);
  }
}
