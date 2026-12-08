package ma.helios.projects;

import static ma.helios.common.Api.demo;

import java.math.BigDecimal;
import java.sql.Timestamp;
import java.time.*;
import org.springframework.boot.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
public class DemoProjects implements ApplicationRunner {
  private final JdbcTemplate db;

  public DemoProjects(JdbcTemplate db) {
    this.db = db;
  }

  record Site(
      String title,
      String kind,
      String city,
      String address,
      String state,
      int power,
      int total,
      int day,
      int hour) {}

  @Override
  @Transactional
  public void run(ApplicationArguments args) {
    if (!demo() || db.queryForObject("select count(*) from dossiers", Integer.class) > 0) return;
    Site[] sites = {
      new Site(
          "Résidence Al Manar",
          "I",
          "Casablanca",
          "18, boulevard Ghandi",
          "IN_PROGRESS",
          24,
          186000,
          0,
          9),
      new Site(
          "Ferme Aït Melloul", "M", "Agadir", "Route de Biougra, lot 7", "PLANNED", 0, 2400, 1, 9),
      new Site(
          "Atelier Atlas",
          "I",
          "Marrakech",
          "Zone industrielle Sidi Ghanem",
          "QUOTE_SENT",
          36,
          252000,
          0,
          0),
      new Site(
          "École Les Oliviers",
          "I",
          "Rabat",
          "14, avenue des Nations Unies",
          "TO_PLAN",
          18,
          129000,
          0,
          0),
      new Site(
          "Domaine Tamesna",
          "M",
          "Témara",
          "Parcelle 12, route de Tamesna",
          "ASSIGNED",
          0,
          0,
          0,
          0),
      new Site(
          "Entrepôt Horizon",
          "I",
          "Tanger",
          "Zone franche, bâtiment C",
          "PLANNED",
          60,
          420000,
          2,
          14),
      new Site(
          "Villa des Orangers",
          "I",
          "Meknès",
          "Quartier Hamria, rue 8",
          "CLOSED",
          12,
          84000,
          -12,
          10),
      new Site(
          "Coopérative Tifawine",
          "M",
          "Taroudant",
          "Route des coopératives",
          "FEEDBACK",
          0,
          1600,
          -1,
          15),
      new Site(
          "Centre Argane",
          "I",
          "Essaouira",
          "Quartier industriel, lot 8",
          "DEPOSIT_REVIEW",
          32,
          237000,
          0,
          0),
      new Site("Riad El Bahia", "M", "Marrakech", "Rue de la Kasbah", "CLOSED", 0, 3200, -6, 9),
      new Site(
          "Halle du Marché",
          "I",
          "Kénitra",
          "Zone Bir Rami, lot 19",
          "CHECKING",
          42,
          295000,
          -1,
          10),
      new Site("Station Anfa", "M", "Casablanca", "35, boulevard d’Anfa", "NEW", 0, 0, 0, 0)
    };
    for (int i = 0; i < sites.length; i++) seed(sites[i], i);
  }

  private void seed(Site s, int i) {
    boolean install = s.kind.equals("I"), assigned = !s.state.equals("NEW"), first = i % 2 == 0;
    String id = "pv-" + (101 + i),
        client = first ? "client" : "client2",
        manager = assigned ? "manager" : null;
    LocalDate today = LocalDate.now();
    var created = Timestamp.valueOf(today.minusDays(32 - i).atTime(9, 0));
    var updated = Timestamp.valueOf(today.minusDays(i / 4).atTime(8 + i % 4, 20));
    var slot = s.hour == 0 ? null : Timestamp.valueOf(today.plusDays(s.day).atTime(s.hour, 0));
    BigDecimal price = BigDecimal.valueOf(s.total);
    BigDecimal paid =
        s.state.equals("CLOSED")
            ? price
            : install
                    && s.total > 0
                    && !s.state.equals("QUOTE_SENT")
                    && !s.state.equals("DEPOSIT_REVIEW")
                ? price.multiply(new BigDecimal("0.20"))
                : BigDecimal.ZERO;
    db.update(
        "insert into"
            + " dossiers(id,title,kind,state,client_id,client_name,manager_id,manager_name,city,address,description,power,study,total,paid,scheduled_at,created_at,updated_at)"
            + " values(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
        id,
        s.title,
        install ? "INSTALLATION" : "MAINTENANCE",
        s.state,
        client,
        first ? "Amine Benali" : "Salma Berrada",
        manager,
        assigned ? "Yassine El Amrani" : null,
        s.city,
        s.address,
        install
            ? "Équiper la toiture du site pour couvrir une partie de sa consommation en"
                  + " autoconsommation."
            : "Contrôler les chaînes photovoltaïques et identifier l’origine de la baisse de"
                  + " rendement.",
        install ? s.power : null,
        s.total == 0
            ? null
            : install
                ? "Étude de toiture et dimensionnement des chaînes réalisés."
                : "Contrôle de l’onduleur et inspection des connexions.",
        s.total == 0 ? null : price,
        paid,
        slot,
        created,
        updated);
    db.update(
        "insert into events(project_id,title,note,actor,at_time) values(?,'Demande"
            + " enregistrée','','Portail client',?)",
        id,
        created);
    if (slot != null) {
      String tech = i % 3 == 0 ? "tech2" : "tech";
      db.update(
          "insert into crew values(?,?,?)",
          id,
          tech,
          tech.equals("tech") ? "Sara Alaoui" : "Omar Idrissi");
      if (s.state.equals("PLANNED") || s.state.equals("IN_PROGRESS"))
        db.update("insert into bookings values(?,?,?)", tech, slot, id);
    }
    if (s.state.equals("DEPOSIT_REVIEW"))
      db.update(
          "insert into payments values(?,?,?,?,?,'PENDING',?)",
          id + "-transfer",
          id,
          "DEPOSIT",
          price.multiply(new BigDecimal("0.20")),
          "DEMO-ARGANE-01",
          updated);
    if (paid.signum() > 0) {
      var deposit = install ? price.multiply(new BigDecimal("0.20")) : BigDecimal.ZERO;
      if (install) addPayment(id, "DEPOSIT", deposit, created);
      if (s.state.equals("CLOSED")) addPayment(id, "BALANCE", price.subtract(deposit), updated);
    }
    String event =
        switch (s.state) {
          case "PLANNED" -> "Intervention planifiée";
          case "CLOSED" -> "Dossier clôturé";
          case "CHECKING", "FEEDBACK" -> "Compte rendu déposé";
          case "IN_PROGRESS" -> "Travaux démarrés";
          case "DEPOSIT_REVIEW" -> "Virement déclaré";
          case "QUOTE_SENT" -> "Devis transmis";
          case "TO_PLAN" -> "Acompte confirmé";
          case "ASSIGNED" -> "Chef de projet affecté";
          default -> "Nouvelle demande";
        };
    if (assigned)
      db.update(
          "insert into events(project_id,title,note,actor,at_time) values(?,?,?,?,?)",
          id,
          event,
          "",
          "Équipe Hélios",
          updated);
    for (String target : new String[] {"@ADMIN", client})
      db.update(
          "insert into notices(project_id,target,title,at_time,delivered) values(?,?,?,?,true)",
          id,
          target,
          event,
          updated);
  }

  private void addPayment(String id, String nature, BigDecimal amount, Timestamp date) {
    db.update(
        "insert into payments values(?,?,?,?,?,'CONFIRMED',?)",
        id + "-" + nature,
        id,
        nature,
        amount,
        "DEMO-" + id + "-" + nature,
        date);
  }
}
