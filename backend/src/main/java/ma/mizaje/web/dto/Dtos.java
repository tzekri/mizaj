package ma.mizaje.web.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import ma.mizaje.domain.Plan;
import ma.mizaje.domain.StaffRole;
import ma.mizaje.domain.SubscriptionStatus;

/** Corps des requêtes et réponses JSON de l'API. */
public final class Dtos {

	private Dtos() {
	}

	// --- Formules ---

	public record PlanView(String code, String name, String description, int price, int drinks, int days, String unit,
			String unitPlural, boolean active) {

		public static PlanView of(Plan p) {
			return new PlanView(p.getCode(), p.getName(), p.getDescription(), p.getPrice(), p.getDrinks(), p.getDays(),
					p.getUnit(), p.getUnitPlural(), p.isActive());
		}
	}

	public record PlanRequest(
			@NotBlank @Size(max = 60) String name,
			@Size(max = 160) String description,
			@Min(1) @Max(100_000) int price,
			@Min(1) @Max(1000) int drinks,
			@Min(1) @Max(366) int days,
			@NotBlank @Size(max = 40) String unit,
			@NotBlank @Size(max = 40) String unitPlural,
			boolean active) {
	}

	// --- Public ---

	/** channel : « sms » si le client demande explicitement le SMS ; sinon canal préféré (WhatsApp). */
	public record OtpStartRequest(@NotBlank String phone, @Size(max = 60) String firstName, @Size(max = 40) String planCode,
			@Size(max = 20) String channel) {
	}

	/** channel : canal réellement utilisé (whatsapp / sms) ; smsAvailable : le client peut demander le SMS. */
	public record OtpStartResponse(String phone, boolean newAccount, int expiresInSeconds, int resendInSeconds,
			String channel, boolean smsAvailable) {
	}

	/**
	 * verification : true si un code est envoyé au client à l'inscription ; false : inscription directe.
	 * maxPerDay : boissons au maximum par jour avec l'abonnement (0 = sans limite).
	 */
	public record SignupConfig(boolean verification, int maxPerDay) {
	}

	/** Inscription directe (sans code), quand l'envoi de code n'est pas configuré. */
	public record SignupRequest(@NotBlank String phone, @Size(max = 60) String firstName, @Size(max = 40) String planCode) {
	}

	public record OtpVerifyRequest(@NotBlank String phone, @NotBlank @Pattern(regexp = "\\d{6}") String code) {
	}

	public record CustomerSession(String token, CardView card) {
	}

	// --- Client ---

	public record HistoryEntry(Instant at, String shop) {
	}

	/** plan : formule de la période en cours, sinon celle choisie par le client. */
	/** drinksToday : boissons servies aujourd'hui ; maxPerDay : limite par jour (0 = sans limite). */
	public record CardView(String firstName, String phone, String qrToken, SubscriptionStatus status,
			int drinksLeft, int drinksTotal, Instant activatedAt, Instant expiresAt, PlanView plan,
			List<HistoryEntry> history, int drinksToday, int maxPerDay, LoyaltyView loyalty) {
	}

	/**
	 * Carte de fidélité : stamps tampons sur goal (une boisson achetée = un tampon), la boisson suivante est offerte ;
	 * rewards : boissons offertes à servir ; undoableEventId : dernière opération encore annulable (côté barista).
	 */
	public record LoyaltyView(int stamps, int goal, int rewards, Instant lastAt, Long undoableEventId, int stampsToday, int maxPerDay) {
	}

	public record UpdateProfileRequest(@Size(max = 60) String firstName, @Size(max = 40) String planCode) {
	}

	// --- Personnel ---

	public record StaffLoginRequest(@NotBlank @Email String email, @NotBlank String password) {
	}

	public record StaffSession(String token, String name, StaffRole role, String shop) {
	}

	/** plan : formule de la période en cours ; preferredPlan : formule à proposer à l'activation. */
	/** drinksToday : boissons servies aujourd'hui ; maxPerDay : limite par jour (0 = sans limite). */
	public record StaffCardView(long customerId, String firstName, String phone, SubscriptionStatus status,
			int drinksLeft, int drinksTotal, Instant activatedAt, Instant expiresAt, Instant lastRedemptionAt,
			Long undoableRedemptionId, Instant memberSince, PlanView plan, PlanView preferredPlan, int drinksToday, int maxPerDay,
			LoyaltyView loyalty) {
	}

	/** Tampons de fidélité à poser : une boisson achetée = un tampon (plusieurs pour une commande groupée). */
	public record StampRequest(@jakarta.validation.constraints.Min(1) @jakarta.validation.constraints.Max(10) int count, boolean force) {
	}

	/** Carte créée au comptoir pour un client qui ne l'a pas encore (fidélité). */
	public record CounterSignupRequest(@NotBlank String phone, @Size(max = 60) String firstName) {
	}

	/** Nom du client corrigé au comptoir. */
	public record RenameCustomerRequest(@NotBlank @Size(max = 60) String firstName) {
	}

	public record ScanRequest(@NotBlank String token) {
	}

	/** Code donné de vive voix au client pour récupérer sa carte sur un nouveau téléphone. */
	public record RecoveryCodeView(String code, Instant expiresAt) {
	}

	public record RedeemRequest(boolean force) {
	}

	public record ActivateRequest(@Size(max = 40) String planCode, boolean confirmReplace) {
	}

	public record TodayView(String shop, long redemptions, long activations, long stamps, long rewards) {
	}

	// --- Administration ---

	public record StatsView(long customers, long activeSubscriptions, long revenueThisMonth,
			long activationsThisMonth, long redemptionsToday, long redemptionsThisMonth) {
	}

	public record StaffView(long id, String fullName, String email, StaffRole role, String shop, boolean active) {
	}

	public record CreateStaffRequest(@NotBlank @Size(max = 80) String fullName, @NotBlank @Email String email,
			@NotBlank @Size(min = 8, max = 72) String password, @NotNull StaffRole role, @Size(max = 60) String shop) {
	}

	public record SubscriberView(long customerId, String firstName, String phone, String planName, SubscriptionStatus status,
			int drinksLeft, Instant expiresAt) {
	}

	/** Réglage de l'abonnement : boissons au maximum par jour et par abonné (0 = sans limite). */
	/** Carte de fidélité : tampons au maximum par jour et par client (0 = sans limite). */
	public record LoyaltyRules(@jakarta.validation.constraints.Min(0) @jakarta.validation.constraints.Max(10) int maxStampsPerDay) {
	}

	public record SubscriptionRules(@jakarta.validation.constraints.Min(0) @jakarta.validation.constraints.Max(20) int maxPerDay) {
	}
}
