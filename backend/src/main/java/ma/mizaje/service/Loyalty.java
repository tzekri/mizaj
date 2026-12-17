package ma.mizaje.service;

/** Règle de la carte de fidélité : après STAMPS_FOR_REWARD boissons achetées, la suivante est offerte. */
public final class Loyalty {

	public static final int STAMPS_FOR_REWARD = 9;

	/** Tampons au maximum par jour et par client, par défaut : réglable dans l'administration (PlanService). */
	public static final int MAX_STAMPS_PER_DAY = 2;

	private Loyalty() {
	}
}
