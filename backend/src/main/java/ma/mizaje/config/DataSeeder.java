package ma.mizaje.config;

import java.util.List;
import java.util.Map;
import ma.mizaje.domain.JuiceCategory;
import ma.mizaje.domain.JuiceIngredient;
import ma.mizaje.domain.AppSetting;
import ma.mizaje.domain.Plan;
import ma.mizaje.domain.StaffRole;
import ma.mizaje.domain.StaffUser;
import ma.mizaje.repo.AppSettingRepository;
import ma.mizaje.repo.JuiceIngredientRepository;
import ma.mizaje.repo.PlanRepository;
import ma.mizaje.repo.StaffUserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Au démarrage : formules d'abonnement de départ (si aucune n'existe), compte administrateur
 * et barista de démonstration s'ils n'existent pas encore.
 */
@Component
@Order(1)
public class DataSeeder implements ApplicationRunner {

	private static final Logger log = LoggerFactory.getLogger(DataSeeder.class);
	static final String DEMO_BARISTA = "barista@kidima.ma";

	private final StaffUserRepository staffUsers;
	private final PlanRepository plans;
	private final JuiceIngredientRepository juiceIngredients;
	private final PasswordEncoder passwordEncoder;
	private final AppSettingRepository settings;
	private final String adminEmail;
	private final String adminPassword;
	private final boolean seedDemo;
	private final JdbcTemplate jdbc;

	public DataSeeder(StaffUserRepository staffUsers, PlanRepository plans, JuiceIngredientRepository juiceIngredients,
			PasswordEncoder passwordEncoder, AppSettingRepository settings,
			@Value("${app.admin.email}") String adminEmail, @Value("${app.admin.password}") String adminPassword,
			@Value("${app.seed-demo}") boolean seedDemo, JdbcTemplate jdbc) {
		this.jdbc = jdbc;
		this.staffUsers = staffUsers;
		this.plans = plans;
		this.juiceIngredients = juiceIngredients;
		this.passwordEncoder = passwordEncoder;
		this.settings = settings;
		this.adminEmail = adminEmail.trim().toLowerCase();
		this.adminPassword = adminPassword;
		this.seedDemo = seedDemo;
	}

	@Override
	@Transactional
	public void run(ApplicationArguments args) {
		if (plans.count() == 0) {
			plans.save(new Plan("decouverte", "Découverte", "Pour essayer, sans engagement", 50, 10, 15, "espresso", "espressos", 1));
			plans.save(new Plan("espresso", "Espresso", "Le classique : un espresso par jour", 135, 30, 30, "espresso", "espressos", 2));
			plans.save(new Plan("lait-douceur", "Lait & Douceur", "Cappuccino, latte, flat white, nouss-nouss…", 210, 30, 30,
					"boisson au lait", "boissons au lait", 3));
			log.info("Formules d'abonnement de départ créées (Découverte, Espresso, Lait & Douceur).");
			settings.save(new AppSetting(PLAN_PRICES_2026_10, "done")); // formules de départ déjà aux nouveaux tarifs
		}
		updateFormerPlanPrices();
		if (juiceIngredients.count() == 0) {
			seedJuiceIngredients();
		}
		addMissingJuicePhotos();
		hideRemovedFruits();
		switchToSmoothieBases();
		addSmoothieIngredients();
		renameLegacyStaffEmails();
		renameShop("Farah Salam", "Oulfa");
		if (adminEmail.isBlank() || adminPassword.length() < 8) {
			log.warn("ADMIN_EMAIL / ADMIN_PASSWORD (8 caractères min.) non renseignés : aucun compte administrateur créé.");
		} else if (!staffUsers.existsByEmailIgnoreCase(adminEmail)) {
			staffUsers.save(new StaffUser("Administrateur", adminEmail, passwordEncoder.encode(adminPassword), StaffRole.ADMIN, null));
			log.info("Compte administrateur créé : {}", adminEmail);
		}
		if (seedDemo && !staffUsers.existsByEmailIgnoreCase(DEMO_BARISTA)) {
			staffUsers.save(new StaffUser("Barista Démo", DEMO_BARISTA, passwordEncoder.encode("barista1234"), StaffRole.BARISTA, "Oulfa"));
			log.info("Compte barista de démonstration créé : {} / barista1234", DEMO_BARISTA);
		}
	}

	/**
	 * Coffee shop renommé (« Farah Salam » → « Oulfa ») : comptes barista, historique et pubs partenaires suivent,
	 * pour que les statistiques par coffee shop restent d'un seul tenant. Fait une seule fois.
	 */
	private void renameShop(String from, String to) {
		String key = "shop-renamed:" + from + "->" + to;
		if (settings.existsById(key)) {
			return;
		}
		int n = 0;
		for (String table : List.of("staff_users", "redemptions", "subscriptions", "loyalty_events", "chrono_prizes",
				"juice_orders", "partner_displays")) {
			n += jdbc.update("update " + table + " set shop = ? where shop = ?", to, from);
		}
		n += jdbc.update("update partners set shops = replace(shops, ?, ?) where shops like ?", from, to, "%" + from + "%");
		settings.save(new AppSetting(key, "done"));
		log.info("Coffee shop « {} » renommé en « {} » ({} lignes).", from, to, n);
	}

	/** Anciens noms de domaine des comptes (Mizaj, Mizaje, Marokoffy) : ils deviennent …@kidima.ma. */
	private static final List<String> LEGACY_DOMAINS = List.of("@mizajcoffee.ma", "@mizajecoffee.ma", "@marokoffy.ma");

	/** Comptes créés sous un ancien nom de la marque : adresse renommée, mot de passe inchangé. */
	private void renameLegacyStaffEmails() {
		for (StaffUser u : staffUsers.findAll()) {
			String email = u.getEmail();
			for (String domain : LEGACY_DOMAINS) {
				if (email.toLowerCase().endsWith(domain)) {
					String renamed = email.substring(0, email.length() - domain.length()) + "@kidima.ma";
					if (!staffUsers.existsByEmailIgnoreCase(renamed)) {
						u.setEmail(renamed);
						log.info("Compte renommé : {} → {}", email, renamed);
					}
				}
			}
		}
	}

	static final String FRUITS_REMOVED_2026_11 = "juice.fruits-removed.2026-11";
	/** Fruits retirés du composeur (novembre 2026). */
	static final List<String> REMOVED_FRUITS = List.of("pasteque", "grenade");

	/**
	 * Pastèque et grenade ne sont plus proposées : masquées une seule fois (pas supprimées, les anciens jus restent lisibles).
	 * L'administrateur peut les reproposer ensuite, ce choix n'est jamais écrasé.
	 */
	void hideRemovedFruits() {
		if (settings.existsById(FRUITS_REMOVED_2026_11)) {
			return;
		}
		settings.save(new AppSetting(FRUITS_REMOVED_2026_11, "done"));
		for (String code : REMOVED_FRUITS) {
			juiceIngredients.findByCode(code).filter(JuiceIngredient::isAvailable).ifPresent(i -> {
				i.update(i.getName(), i.getCategory(), i.getPrice(), i.getColor(), false);
				log.info("Ingrédient retiré du composeur : {}", i.getName());
			});
		}
	}

	static final String SMOOTHIE_2026_11 = "juice.smoothie.2026-11";
	/** Bases des smoothies : code, nom, supplément (DH), couleur. */
	static final List<Object[]> SMOOTHIE_BASES = List.of(
			new Object[] {"yaourt", "Yaourt nature", 0, "#f3ede2"},
			new Object[] {"lait-amande", "Lait d'amande", 3, "#ead9bf"},
			new Object[] {"orange", "Jus d'orange", 0, "#f7a21b"});

	/**
	 * Le composeur de jus devient « Compose ton smoothie » (novembre 2026) : trois bases (yaourt, lait d'amande, jus d'orange),
	 * les autres bases sont masquées (pas supprimées, les anciennes commandes restent lisibles). Une seule fois : l'administrateur
	 * peut ensuite tout modifier.
	 */
	void switchToSmoothieBases() {
		if (settings.existsById(SMOOTHIE_2026_11)) {
			return;
		}
		settings.save(new AppSetting(SMOOTHIE_2026_11, "done"));
		List<String> codes = SMOOTHIE_BASES.stream().map(b -> (String) b[0]).toList();
		for (int k = 0; k < SMOOTHIE_BASES.size(); k++) {
			Object[] b = SMOOTHIE_BASES.get(k);
			String code = (String) b[0];
			JuiceIngredient base = juiceIngredients.findByCode(code).orElse(null);
			if (base == null) {
				juiceIngredients.save(new JuiceIngredient(code, (String) b[1], JuiceCategory.BASE, (Integer) b[2], (String) b[3], k));
				log.info("Base de smoothie ajoutée : {}", b[1]);
			} else {
				base.update((String) b[1], JuiceCategory.BASE, base.getPrice(), base.getColor(), true);
			}
		}
		juiceIngredients.findAll().stream()
				.filter(i -> i.getCategory() == JuiceCategory.BASE && !codes.contains(i.getCode()) && i.isAvailable())
				.forEach(i -> {
					i.update(i.getName(), i.getCategory(), i.getPrice(), i.getColor(), false);
					log.info("Base retirée (smoothies) : {}", i.getName());
				});
	}

	static final String SMOOTHIE_EXTRAS_2026_11 = "juice.smoothie-extras.2026-11";
	/** Ingrédients des smoothies célèbres : code, nom, type, supplément (DH), couleur. */
	static final List<Object[]> SMOOTHIE_EXTRAS = List.of(
			new Object[] {"dattes", "Dattes", JuiceCategory.FRUIT, 4, "#7b4a2a"},
			new Object[] {"ananas", "Ananas", JuiceCategory.FRUIT, 4, "#f4c542"},
			new Object[] {"cacao", "Cacao", JuiceCategory.EXTRA, 2, "#4a2c1d"},
			new Object[] {"beurre-cacahuete", "Beurre de cacahuète", JuiceCategory.EXTRA, 4, "#c58b4c"},
			new Object[] {"avoine", "Flocons d'avoine", JuiceCategory.EXTRA, 2, "#e4d3a8"});

	/**
	 * Ingrédients des smoothies célèbres (dattes, cacao, beurre de cacahuète, avoine) ; l'ananas, ancienne base, devient un fruit.
	 * Une seule fois : l'administrateur peut ensuite les masquer ou changer leur prix.
	 */
	void addSmoothieIngredients() {
		if (settings.existsById(SMOOTHIE_EXTRAS_2026_11)) {
			return;
		}
		settings.save(new AppSetting(SMOOTHIE_EXTRAS_2026_11, "done"));
		int order = 100;
		for (Object[] e : SMOOTHIE_EXTRAS) {
			String code = (String) e[0];
			JuiceCategory category = (JuiceCategory) e[2];
			JuiceIngredient existing = juiceIngredients.findByCode(code).orElse(null);
			if (existing == null) {
				juiceIngredients.save(new JuiceIngredient(code, (String) e[1], category, (Integer) e[3], (String) e[4], order++));
				log.info("Ingrédient de smoothie ajouté : {}", e[1]);
			} else {
				existing.update(existing.getName(), category, existing.getPrice(), existing.getColor(), true);
			}
		}
	}

	static final String PLAN_PRICES_2026_10 = "plans.prices.2026-10";

	/**
	 * Nouveaux tarifs (octobre 2026) : Découverte 45 → 50 DH, Espresso 120 → 135 DH, Lait & Douceur 220 → 210 DH. Appliqués une seule fois, et seulement si
	 * l'administrateur n'a pas déjà changé le prix ; les abonnements déjà activés gardent le prix payé.
	 */
	void updateFormerPlanPrices() {
		if (settings.existsById(PLAN_PRICES_2026_10)) {
			return; // déjà appliqué : un prix choisi ensuite dans l'administration n'est jamais écrasé
		}
		settings.save(new AppSetting(PLAN_PRICES_2026_10, "done"));
		for (String[] change : new String[][] {{"decouverte", "45", "50"}, {"espresso", "120", "135"}, {"lait-douceur", "220", "210"}}) {
			plans.findByCode(change[0]).filter(p -> p.getPrice() == Integer.parseInt(change[1])).ifPresent(p -> {
				p.update(p.getName(), p.getDescription(), Integer.parseInt(change[2]), p.getDrinks(), p.getDays(), p.getUnit(),
						p.getUnitPlural());
				log.info("Formule {} : {} → {} DH", p.getName(), change[1], change[2]);
			});
		}
	}

	/** Photos Unsplash (licence libre) des ingrédients de départ, par code. */
	static final Map<String, String> JUICE_PHOTOS = Map.ofEntries(
			Map.entry("orange", "1632371027159-3e411104c6ea"),
			Map.entry("citronnade", "1587486937303-32eaa2134b78"),
			Map.entry("pomme", "1705147296208-dffaf3fe5d7c"),
			Map.entry("ananas", "1490885578174-acda8905c2c6"),
			Map.entry("carotte", "1589927986089-35812388d1f4"),
			Map.entry("lait", "1602153508753-4ace888c10a0"),
			Map.entry("fraise", "1640958899516-c08a59225611"),
			Map.entry("mangue", "1553279768-865429fa0078"),
			Map.entry("banane", "1587132137056-bfbf0166836e"),
			Map.entry("avocat", "1519162808019-7de1683fa2ad"),
			Map.entry("kiwi", "1662303645991-185042acc773"),
			Map.entry("fruits-rouges", "1710528184650-fc75ae862c13"),
			Map.entry("menthe", "1588908933351-eeb8cd4c4521"),
			Map.entry("gingembre", "1615484478243-c94e896edbae"),
			Map.entry("miel", "1655169947079-5b2a38815147"),
			Map.entry("citron-vert", "1619678544337-4a173360decd"),
			Map.entry("amandes", "1772986796415-d38ed846bca7"),
			Map.entry("fleur-oranger", "1780027069438-24abd628e0ba"));

	static String unsplash(String id) {
		return "https://images.unsplash.com/photo-" + id + "?auto=format&fit=crop&w=240&h=240&q=70";
	}

	/** Ajoute la photo par défaut aux ingrédients de départ qui n'en ont pas (bases créées avant l'ajout des photos). */
	private void addMissingJuicePhotos() {
		juiceIngredients.findAll().stream()
				.filter(i -> i.getImage() == null && JUICE_PHOTOS.containsKey(i.getCode()))
				.forEach(i -> i.setImage(unsplash(JUICE_PHOTOS.get(i.getCode()))));
	}

	/** Ingrédients de départ du composeur de jus (prix = supplément pour un 33 cl, modifiables dans l'administration). */
	private void seedJuiceIngredients() {
		Object[][] all = {
				{"orange", "Orange pressée", JuiceCategory.BASE, 0, "#f7a21b"},
				{"citronnade", "Citronnade", JuiceCategory.BASE, 0, "#ecd85a"},
				{"pomme", "Pomme", JuiceCategory.BASE, 3, "#c9d65a"},
				{"ananas", "Ananas", JuiceCategory.BASE, 4, "#f4c542"},
				{"carotte", "Carotte", JuiceCategory.BASE, 2, "#ef8a2a"},
				{"lait", "Lait (smoothie)", JuiceCategory.BASE, 2, "#f1e9db"},
				{"fraise", "Fraise", JuiceCategory.FRUIT, 5, "#e5414f"},
				{"mangue", "Mangue", JuiceCategory.FRUIT, 6, "#f9a825"},
				{"banane", "Banane", JuiceCategory.FRUIT, 4, "#f2e19c"},
				{"avocat", "Avocat", JuiceCategory.FRUIT, 8, "#93b44f"},
				{"kiwi", "Kiwi", JuiceCategory.FRUIT, 5, "#7cb342"},
				{"fruits-rouges", "Fruits rouges", JuiceCategory.FRUIT, 7, "#a8264a"},
				{"menthe", "Menthe fraîche", JuiceCategory.EXTRA, 2, "#3e9b5b"},
				{"gingembre", "Gingembre", JuiceCategory.EXTRA, 2, "#d8b26a"},
				{"miel", "Miel", JuiceCategory.EXTRA, 3, "#dfa530"},
				{"citron-vert", "Citron vert", JuiceCategory.EXTRA, 2, "#9ccc65"},
				{"amandes", "Amandes", JuiceCategory.EXTRA, 4, "#c8a27a"},
				{"fleur-oranger", "Fleur d'oranger", JuiceCategory.EXTRA, 2, "#f6eccd"},
		};
		int order = 1;
		for (Object[] i : all) {
			juiceIngredients.save(new JuiceIngredient((String) i[0], (String) i[1], (JuiceCategory) i[2], (Integer) i[3], (String) i[4], order++));
		}
		log.info("Ingrédients du composeur créés ({}).", all.length);
	}
}
