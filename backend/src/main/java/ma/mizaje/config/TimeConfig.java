package ma.mizaje.config;

import java.time.Clock;
import java.time.ZoneId;
import java.time.ZoneOffset;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class TimeConfig {

	@Bean
	Clock clock() {
		return Clock.systemUTC();
	}

	/**
	 * Fuseau qui définit « aujourd'hui » pour les statistiques des coffee shops.
	 * Le Maroc est revenu à l'heure GMT le 20 septembre 2026, avant la mise en service du site ; les versions de Java
	 * qui ne le savent pas encore restent à GMT+1 et changeraient de jour à 23 h : on fixe donc GMT.
	 */
	@Bean
	ZoneId appZone(@Value("${app.timezone}") String zone) {
		return "Africa/Casablanca".equals(zone) ? ZoneOffset.UTC : ZoneId.of(zone);
	}
}
