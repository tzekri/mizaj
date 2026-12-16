package ma.mizaje.push;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.Locale;
import ma.mizaje.domain.Subscription;
import ma.mizaje.repo.SubscriptionRepository;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** Rappels automatiques : abonnement qui se termine dans les 3 jours avec des boissons restantes (une fois par période). */
@Component
public class PushReminders {

	static final Duration BEFORE_EXPIRY = Duration.ofDays(3);
	private static final DateTimeFormatter DAY = DateTimeFormatter.ofPattern("d MMMM", Locale.FRENCH);

	private final SubscriptionRepository subscriptions;
	private final PushService push;
	private final Clock clock;
	private final ZoneId zone;

	public PushReminders(SubscriptionRepository subscriptions, PushService push, Clock clock, ZoneId appZone) {
		this.subscriptions = subscriptions;
		this.push = push;
		this.clock = clock;
		this.zone = appZone;
	}

	/** Chaque jour à 11 h (heure du Maroc) : pas de notification la nuit. */
	@Scheduled(cron = "0 0 11 * * *", zone = "${app.timezone}")
	@Transactional
	public void expiringSubscriptions() {
		Instant now = Instant.now(clock);
		for (Subscription s : subscriptions.findLatestPerCustomer()) {
			if (s.getExpiryReminderAt() == null && s.getDrinksLeft() > 0 && s.getExpiresAt().isAfter(now)
					&& s.getExpiresAt().isBefore(now.plus(BEFORE_EXPIRY))) {
				s.setExpiryReminderAt(now);
				int n = s.getDrinksLeft();
				push.notify(s.getCustomer(), new PushService.Message("⏳ Votre abonnement se termine bientôt",
						"Il vous reste " + n + (n > 1 ? " boissons" : " boisson") + ", valables jusqu'au "
								+ DAY.format(s.getExpiresAt().atZone(zone)) + ". Passez les savourer chez Kidima !",
						"/ma-carte"));
			}
		}
	}
}
