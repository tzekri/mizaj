package ma.mizaje.push;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.Map;
import ma.mizaje.security.Principals;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

/** Notifications web : clé publique, abonnement du téléphone du client, envoi depuis l'administration. */
@RestController
public class PushController {

	public record SubscribeRequest(@NotBlank @Size(max = 1000) String endpoint, @NotBlank @Size(max = 200) String p256dh,
			@NotBlank @Size(max = 100) String auth) {
	}

	public record EndpointRequest(@NotBlank @Size(max = 1000) String endpoint) {
	}

	/** url : page du site ouverte au toucher (« /fidelite », « /menu »…). */
	public record BroadcastRequest(@NotBlank @Size(max = 60) String title, @NotBlank @Size(max = 180) String body,
			@Size(max = 200) @Pattern(regexp = "(|/\\S*)", message = "doit commencer par / (ex. /menu)") String url) {
	}

	public record Audience(long customers, long devices) {
	}

	private final PushService push;

	public PushController(PushService push) {
		this.push = push;
	}

	@GetMapping("/api/public/push/key")
	Map<String, String> key() {
		return Map.of("publicKey", push.publicKey());
	}

	@PostMapping("/api/me/push")
	Map<String, Boolean> subscribe(@Valid @RequestBody SubscribeRequest req) {
		push.subscribe(Principals.currentId(), req.endpoint(), req.p256dh(), req.auth());
		return Map.of("subscribed", true);
	}

	@PostMapping("/api/me/push/remove")
	Map<String, Boolean> unsubscribe(@Valid @RequestBody EndpointRequest req) {
		push.unsubscribe(Principals.currentId(), req.endpoint());
		return Map.of("subscribed", false);
	}

	@PostMapping("/api/me/push/status")
	Map<String, Boolean> status(@Valid @RequestBody EndpointRequest req) {
		return Map.of("subscribed", push.isSubscribed(Principals.currentId(), req.endpoint()));
	}

	@GetMapping("/api/admin/push")
	Audience audience() {
		long[] a = push.audience();
		return new Audience(a[0], a[1]);
	}

	@PostMapping("/api/admin/push/broadcast")
	Map<String, Integer> broadcast(@Valid @RequestBody BroadcastRequest req) {
		String url = req.url() == null || req.url().isBlank() ? "/" : req.url();
		return Map.of("devices", push.broadcast(new PushService.Message(req.title().trim(), req.body().trim(), url)));
	}
}
