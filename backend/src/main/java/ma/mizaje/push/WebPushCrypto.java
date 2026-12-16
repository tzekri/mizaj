package ma.mizaje.push;

import java.math.BigInteger;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.KeyFactory;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.PrivateKey;
import java.security.SecureRandom;
import java.security.Signature;
import java.security.interfaces.ECPublicKey;
import java.security.spec.ECGenParameterSpec;
import java.security.spec.ECParameterSpec;
import java.security.spec.ECPoint;
import java.security.spec.ECPublicKeySpec;
import java.security.spec.PKCS8EncodedKeySpec;
import java.util.Arrays;
import java.util.Base64;
import javax.crypto.Cipher;
import javax.crypto.KeyAgreement;
import javax.crypto.Mac;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;

/**
 * Notifications web sans bibliothèque externe : clés VAPID (RFC 8292) et chiffrement du message « aes128gcm » (RFC 8291),
 * avec les seuls outils cryptographiques du JDK (courbe P-256).
 */
public final class WebPushCrypto {

	private static final SecureRandom RANDOM = new SecureRandom();
	private static final Base64.Encoder B64URL = Base64.getUrlEncoder().withoutPadding();
	private static final Base64.Decoder B64URL_DEC = Base64.getUrlDecoder();
	private static final ECParameterSpec P256 = p256();

	private WebPushCrypto() {
	}

	public static KeyPair newKeyPair() {
		try {
			KeyPairGenerator g = KeyPairGenerator.getInstance("EC");
			g.initialize(new ECGenParameterSpec("secp256r1"), RANDOM);
			return g.generateKeyPair();
		} catch (GeneralSecurityException e) {
			throw new IllegalStateException(e);
		}
	}

	/** Clé publique au format « point non compressé » (65 octets) : celui attendu par les navigateurs. */
	public static byte[] rawPublic(ECPublicKey key) {
		byte[] out = new byte[65];
		out[0] = 4;
		copyFixed(key.getW().getAffineX(), out, 1);
		copyFixed(key.getW().getAffineY(), out, 33);
		return out;
	}

	public static ECPublicKey publicFromRaw(byte[] raw) throws GeneralSecurityException {
		if (raw.length != 65 || raw[0] != 4) {
			throw new GeneralSecurityException("Clé publique P-256 invalide");
		}
		ECPoint w = new ECPoint(new BigInteger(1, Arrays.copyOfRange(raw, 1, 33)), new BigInteger(1, Arrays.copyOfRange(raw, 33, 65)));
		return (ECPublicKey) KeyFactory.getInstance("EC").generatePublic(new ECPublicKeySpec(w, P256));
	}

	/** Clé privée P-256 à partir de son scalaire brut (32 octets). */
	static PrivateKey privateFromRaw(byte[] d) throws GeneralSecurityException {
		return KeyFactory.getInstance("EC").generatePrivate(new java.security.spec.ECPrivateKeySpec(new BigInteger(1, d), P256));
	}

	public static PrivateKey privateFromPkcs8(byte[] pkcs8) throws GeneralSecurityException {
		return KeyFactory.getInstance("EC").generatePrivate(new PKCS8EncodedKeySpec(pkcs8));
	}

	/** En-tête Authorization VAPID : jeton ES256 signé pour l'origine du service de notification. */
	public static String vapidAuthorization(String endpoint, String subject, PrivateKey privateKey, byte[] rawPublicKey,
			long expiresEpochSeconds) throws GeneralSecurityException {
		java.net.URI uri = java.net.URI.create(endpoint);
		String audience = uri.getScheme() + "://" + uri.getHost() + (uri.getPort() == -1 ? "" : ":" + uri.getPort());
		String header = b64("{\"typ\":\"JWT\",\"alg\":\"ES256\"}".getBytes(StandardCharsets.UTF_8));
		String claims = b64(("{\"aud\":\"" + audience + "\",\"exp\":" + expiresEpochSeconds + ",\"sub\":\"" + subject + "\"}")
				.getBytes(StandardCharsets.UTF_8));
		Signature sig = Signature.getInstance("SHA256withECDSAinP1363Format");
		sig.initSign(privateKey);
		sig.update((header + "." + claims).getBytes(StandardCharsets.US_ASCII));
		return "vapid t=" + header + "." + claims + "." + b64(sig.sign()) + ", k=" + b64(rawPublicKey);
	}

	/** Chiffre le message pour un abonné (clé p256dh et secret auth fournis par son navigateur). */
	public static byte[] encrypt(byte[] payload, String p256dh, String auth) throws GeneralSecurityException {
		byte[] salt = new byte[16];
		RANDOM.nextBytes(salt);
		return encrypt(payload, B64URL_DEC.decode(p256dh), B64URL_DEC.decode(auth), newKeyPair(), salt);
	}

	/** Version déterministe (clé éphémère et sel fournis) : vérifiée avec l'exemple de la RFC 8291. */
	static byte[] encrypt(byte[] payload, byte[] uaPublic, byte[] authSecret, KeyPair ephemeral, byte[] salt)
			throws GeneralSecurityException {
		byte[] asPublic = rawPublic((ECPublicKey) ephemeral.getPublic());

		KeyAgreement ka = KeyAgreement.getInstance("ECDH");
		ka.init(ephemeral.getPrivate());
		ka.doPhase(publicFromRaw(uaPublic), true);
		byte[] ecdhSecret = ka.generateSecret();

		byte[] keyInfo = concat("WebPush: info".getBytes(StandardCharsets.US_ASCII), new byte[] {0}, uaPublic, asPublic);
		byte[] ikm = hkdf(authSecret, ecdhSecret, keyInfo, 32);
		byte[] cek = hkdf(salt, ikm, concat("Content-Encoding: aes128gcm".getBytes(StandardCharsets.US_ASCII), new byte[] {0}), 16);
		byte[] nonce = hkdf(salt, ikm, concat("Content-Encoding: nonce".getBytes(StandardCharsets.US_ASCII), new byte[] {0}), 12);

		Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
		cipher.init(Cipher.ENCRYPT_MODE, new SecretKeySpec(cek, "AES"), new GCMParameterSpec(128, nonce));
		byte[] cipherText = cipher.doFinal(concat(payload, new byte[] {2})); // 0x02 : dernier (et seul) bloc

		ByteBuffer body = ByteBuffer.allocate(16 + 4 + 1 + asPublic.length + cipherText.length);
		body.put(salt).putInt(4096).put((byte) asPublic.length).put(asPublic).put(cipherText);
		return body.array();
	}

	public static String b64(byte[] bytes) {
		return B64URL.encodeToString(bytes);
	}

	public static byte[] unb64(String s) {
		return B64URL_DEC.decode(s);
	}

	/** HKDF-SHA256 (extraction puis un seul bloc d'expansion : longueur ≤ 32). */
	static byte[] hkdf(byte[] salt, byte[] ikm, byte[] info, int length) throws GeneralSecurityException {
		Mac mac = Mac.getInstance("HmacSHA256");
		mac.init(new SecretKeySpec(salt, "HmacSHA256"));
		byte[] prk = mac.doFinal(ikm);
		mac.init(new SecretKeySpec(prk, "HmacSHA256"));
		mac.update(info);
		mac.update((byte) 1);
		return Arrays.copyOf(mac.doFinal(), length);
	}

	private static byte[] concat(byte[]... parts) {
		int n = 0;
		for (byte[] p : parts) {
			n += p.length;
		}
		byte[] out = new byte[n];
		int i = 0;
		for (byte[] p : parts) {
			System.arraycopy(p, 0, out, i, p.length);
			i += p.length;
		}
		return out;
	}

	private static void copyFixed(BigInteger v, byte[] out, int offset) {
		byte[] b = v.toByteArray();
		int len = Math.min(b.length, 32);
		System.arraycopy(b, b.length - len, out, offset + 32 - len, len);
	}

	private static ECParameterSpec p256() {
		try {
			java.security.AlgorithmParameters p = java.security.AlgorithmParameters.getInstance("EC");
			p.init(new ECGenParameterSpec("secp256r1"));
			return p.getParameterSpec(ECParameterSpec.class);
		} catch (GeneralSecurityException e) {
			throw new IllegalStateException(e);
		}
	}
}
