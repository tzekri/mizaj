package ma.mizaje.push;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.security.KeyPair;
import java.security.PrivateKey;
import java.security.interfaces.ECPublicKey;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import ma.mizaje.domain.AppSetting;
import ma.mizaje.domain.Customer;
import ma.mizaje.domain.PushSubscription;
import ma.mizaje.repo.AppSettingRepository;
import ma.mizaje.repo.CustomerRepository;
import ma.mizaje.repo.PushSubscriptionRepository;
import ma.mizaje.web.ApiException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

/**
 * Notifications web (sans application) : abonnement des téléphones des clients et envoi, automatique ou depuis
 * l'administration. Les clés VAPID sont créées au premier démarrage et gardées en base (stables entre les déploiements).
 */
@Service
public class PushService {

	private static final Logger log = LoggerFactory.getLogger(PushService.class);
	static final String KEY_PRIVATE = "push.vapid.private";
	static final String KEY_PUBLIC = "push.vapid.public";

	/** Message : titre, texte et page ouverte au toucher. */
	public record Message(String title, String body, String url) {
	}

	private final PushSubscriptionRepository subscriptions;
	private final CustomerRepository customers;
	private final AppSettingRepository settings;
	private final ObjectMapper json;
	private final Clock clock;
	private final String subject;
	private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();
	private final ExecutorService sender = Executors.newVirtualThreadPerTaskExecutor();

	private volatile PrivateKey privateKey;
	private volatile byte[] publicKey;

	public PushService(PushSubscriptionRepository subscriptions, CustomerRepository customers, AppSettingRepository settings,
			ObjectMapper json, Clock clock, @Value("${app.push.subject:mailto:kidimacoffee@gmail.com}") String subject) {
		this.subscriptions = subscriptions;
		this.customers = customers;
		this.settings = settings;
		this.json = json;
		this.clock = clock;
		this.subject = subject;
	}

	/** Clé publique VAPID (base64url) que le navigateur utilise pour s'abonner. */
	@Transactional
	public String publicKey() {
		ensureKeys();
		return WebPushCrypto.b64(publicKey);
	}

	@Transactional
	public void subscribe(long customerId, String endpoint, String p256dh, String auth) {
		if (!endpoint.startsWith("https://")) {
			throw ApiException.badRequest("Adresse de notification invalide.");
		}
		try {
			WebPushCrypto.publicFromRaw(WebPushCrypto.unb64(p256dh));
			if (WebPushCrypto.unb64(auth).length != 16) {
				throw new IllegalArgumentException();
			}
		} catch (Exception e) {
			throw ApiException.badRequest("Clés de notification invalides.");
		}
		Customer customer = customers.findById(customerId).orElseThrow(() -> ApiException.notFound("Client introuvable."));
		subscriptions.findByEndpoint(endpoint).ifPresentOrElse(s -> s.update(customer, p256dh, auth),
				() -> subscriptions.save(new PushSubscription(customer, endpoint, p256dh, auth, Instant.now(clock))));
	}

	@Transactional
	public void unsubscribe(long customerId, String endpoint) {
		subscriptions.findByEndpoint(endpoint).filter(s -> s.getCustomer().getId() == customerId).ifPresent(subscriptions::delete);
	}

	@Transactional(readOnly = true)
	public boolean isSubscribed(long customerId, String endpoint) {
		return subscriptions.findByEndpoint(endpoint).map(s -> s.getCustomer().getId() == customerId).orElse(false);
	}

	/** Nombre de clients (et d'appareils) qui reçoivent les notifications. */
	@Transactional(readOnly = true)
	public long[] audience() {
		return new long[] {subscriptions.countCustomers(), subscriptions.count()};
	}

	/** Envoie au client (tous ses appareils), après la validation de l'opération en cours ; renvoie le nombre d'appareils. */
	@Transactional
	public int notify(Customer customer, Message message) {
		ensureKeys();
		List<Target> targets = subscriptions.findByCustomer(customer).stream().map(Target::of).toList();
		if (!targets.isEmpty()) {
			afterCommit(() -> targets.forEach(t -> sender.submit(() -> send(t, message))));
		}
		return targets.size();
	}

	/** Identifiants des clients qui reçoivent les notifications. */
	@Transactional(readOnly = true)
	public java.util.Set<Long> subscribedCustomerIds() {
		return subscriptions.findAll().stream().map(s -> s.getCustomer().getId())
				.collect(java.util.stream.Collectors.toSet());
	}

	/** Envoie à tous les clients abonnés ; renvoie le nombre d'appareils visés. */
	@Transactional
	public int broadcast(Message message) {
		ensureKeys();
		List<Target> targets = subscriptions.findAll().stream().map(Target::of).toList();
		targets.forEach(t -> sender.submit(() -> send(t, message)));
		return targets.size();
	}

	private record Target(long id, String endpoint, String p256dh, String auth) {
		static Target of(PushSubscription s) {
			return new Target(s.getId(), s.getEndpoint(), s.getP256dh(), s.getAuth());
		}
	}

	private void send(Target t, Message message) {
		try {
			Map<String, String> payload = new LinkedHashMap<>();
			payload.put("title", message.title());
			payload.put("body", message.body());
			payload.put("url", message.url() == null ? "/" : message.url());
			byte[] body = WebPushCrypto.encrypt(json.writeValueAsBytes(payload), t.p256dh(), t.auth());
			long exp = Instant.now(clock).plus(Duration.ofHours(12)).getEpochSecond();
			HttpRequest req = HttpRequest.newBuilder(URI.create(t.endpoint()))
					.timeout(Duration.ofSeconds(20))
					.header("Authorization", WebPushCrypto.vapidAuthorization(t.endpoint(), subject, privateKey, publicKey, exp))
					.header("Content-Encoding", "aes128gcm")
					.header("Content-Type", "application/octet-stream")
					.header("TTL", String.valueOf(Duration.ofDays(1).toSeconds()))
					.header("Urgency", "normal")
					.POST(HttpRequest.BodyPublishers.ofByteArray(body))
					.build();
			HttpResponse<String> res = http.send(req, HttpResponse.BodyHandlers.ofString());
			int code = res.statusCode();
			if (code == 404 || code == 410) {
				subscriptions.deleteById(t.id()); // appareil désabonné ou navigateur réinstallé
			} else if (code >= 300) {
				log.warn("Notification refusée ({}) par {} : {}", code, URI.create(t.endpoint()).getHost(), res.body());
			}
		} catch (InterruptedException e) {
			Thread.currentThread().interrupt();
		} catch (Exception e) {
			log.warn("Envoi de notification impossible : {}", e.toString());
		}
	}

	private void ensureKeys() {
		if (privateKey != null) {
			return;
		}
		synchronized (this) {
			if (privateKey != null) {
				return;
			}
			try {
				var priv = settings.findById(KEY_PRIVATE);
				var pub = settings.findById(KEY_PUBLIC);
				if (priv.isPresent() && pub.isPresent()) {
					privateKey = WebPushCrypto.privateFromPkcs8(WebPushCrypto.unb64(priv.get().getValue()));
					publicKey = WebPushCrypto.unb64(pub.get().getValue());
				} else {
					KeyPair kp = WebPushCrypto.newKeyPair();
					byte[] raw = WebPushCrypto.rawPublic((ECPublicKey) kp.getPublic());
					settings.save(new AppSetting(KEY_PRIVATE, WebPushCrypto.b64(kp.getPrivate().getEncoded())));
					settings.save(new AppSetting(KEY_PUBLIC, WebPushCrypto.b64(raw)));
					privateKey = kp.getPrivate();
					publicKey = raw;
					log.info("Clés de notification (VAPID) créées.");
				}
			} catch (java.security.GeneralSecurityException e) {
				throw new IllegalStateException("Clés de notification illisibles", e);
			}
		}
	}

	private static void afterCommit(Runnable action) {
		if (TransactionSynchronizationManager.isSynchronizationActive()) {
			TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
				@Override
				public void afterCommit() {
					action.run();
				}
			});
		} else {
			action.run();
		}
	}
}
