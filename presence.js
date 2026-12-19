(() => {
  if (!window.mqtt || !window.crypto?.subtle) return;
  const topic = "quiz-island/5ac61ce93bf94ec7/v1";
  const publicKey = "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAED490DVHrdmG8fA9kQeDGOXRZFCUTwVdmTVVs6cIeFPxThCcj9dzjjIr/5XRdXszS0SOhHDoQKtviJAThlONHQw==";
  const decode = value => Uint8Array.from(atob(value), c => c.charCodeAt(0));
  const encoder = new TextEncoder();
  const key = crypto.subtle.importKey("spki", decode(publicKey),
    { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
  const localId = crypto.randomUUID();
  let client;

  function browserId() {
    try {
      const name = "quiz-island-presence";
      if (!localStorage.getItem(name)) localStorage.setItem(name, localId);
      return localStorage.getItem(name) || localId;
    } catch {
      return localId;
    }
  }

  async function respond(connection, payload) {
    if (payload.length > 160) return;
    const [time, nonce, signature] = payload.toString().split(".");
    if (!/^\d{13}$/.test(time) || Math.abs(Date.now() - Number(time)) > 120000) return;
    if (!/^[a-f0-9]{32}$/.test(nonce) || !signature) return;
    const valid = await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" },
      await key, decode(signature), encoder.encode(time + "." + nonce));
    if (!valid) return;
    const digest = await crypto.subtle.digest("SHA-256", encoder.encode(nonce + browserId()));
    if (connection === client && connection.connected && document.visibilityState === "visible") {
      connection.publish(topic + "/" + nonce, btoa(String.fromCharCode(...new Uint8Array(digest))));
    }
  }

  function update() {
    if (document.visibilityState !== "visible" || !navigator.onLine) {
      client?.end(true);
      client = undefined;
      return;
    }
    if (client) return;
    const connection = mqtt.connect("wss://broker.emqx.io:8084/mqtt", {
      reconnectPeriod: 15000, connectTimeout: 10000, resubscribe: false
    });
    client = connection;
    connection.on("connect", () => connection.subscribe(topic + "/ask"));
    connection.on("error", () => {}); // MQTT retries independently of the quiz.
    connection.on("message", (_, payload) => respond(connection, payload).catch(() => {}));
  }

  document.addEventListener("visibilitychange", update);
  window.addEventListener("online", update);
  window.addEventListener("offline", update);
  window.addEventListener("pageshow", update);
  update();
})();
