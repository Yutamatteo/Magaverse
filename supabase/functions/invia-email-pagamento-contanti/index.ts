// Supabase Edge Function — scattata non appena una riga viene inserita in
// pagamenti_contanti (modulo "paga in contanti"). Invia UNA sola email, al
// cliente: il QR d'ingresso, con l'avviso che non è ancora attivo finché lo
// staff non conferma il pagamento in contanti dal pannello.
// Se la riga nasce già con stato 'confermato' (email rimandata a chi ha pagato),
// l'email del Gala dice che il pagamento è ricevuto e il QR è attivo.
//
// Ogni richiesta ha una serata (colonna `serata`): il testo dell'email
// cambia di conseguenza. Oggi il modulo pubblico accetta solo il Maga Gala
// (Capodanno 2026); il testo di Halloween resta per le righe vecchie.
//
// Il QR diventa scansionabile solo quando lo staff conferma il pagamento
// (vedi valida_ingresso_contanti, che accetta solo la serata attiva).
//
// Deploy:
//   supabase functions deploy invia-email-pagamento-contanti --no-verify-jwt
// Database Webhook (Database > Webhooks) su pagamenti_contanti, evento Insert,
// header x-webhook-secret = WEBHOOK_SECRET.

// deno-lint-ignore-file no-explicit-any

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY")!;
const WEBHOOK_SECRET = Deno.env.get("WEBHOOK_SECRET")!;
const FROM_EMAIL = "Magaparty <noreply@magaverse.it>"; // dominio verificato su Resend
const WHATSAPP = "393927710510";

// I dati arrivano dal modulo pubblico: mai metterli nell'HTML senza escape.
function esc(v: unknown): string {
  return String(v ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!)
  );
}

async function inviaEmail(to: string, subject: string, html: string) {
  return await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ from: FROM_EMAIL, to, subject, html }),
  });
}

function emailGala(row: any, qrImageUrl: string) {
  const wa = `https://wa.me/${WHATSAPP}?text=${
    encodeURIComponent(`Ciao! Ho fatto la richiesta per il Maga Gala in contanti a nome ${row.nome} ${row.cognome}.`)
  }`;
  const testo = row.stato === "confermato"
    ? `
    <p style="font-size:15px;line-height:1.6;margin:0 0 20px">
      Ciao <strong>${esc(row.nome)}</strong>, abbiamo ricevuto il tuo pagamento per il Maga Gala, giovedì 31 dicembre dalle 23 in Via Maiori 1, Magazzeno.
      Ecco il QR da mostrare all'ingresso: <strong>è già attivo</strong>.
    </p>`
    : `
    <p style="font-size:15px;line-height:1.6;margin:0 0 14px">
      Ciao <strong>${esc(row.nome)}</strong>, abbiamo ricevuto la tua richiesta per il Maga Gala, giovedì 31 dicembre dalle 23 in Via Maiori 1, Magazzeno.
      Ecco il QR da mostrare all'ingresso: <strong>non è ancora attivo</strong>. Lo attiviamo appena completi il
      pagamento in contanti con noi.
    </p>
    <p style="font-size:15px;line-height:1.6;margin:0 0 20px">
      Prezzo e pagamento li concordiamo su WhatsApp: se non ti abbiamo ancora scritto, scrivici tu.
    </p>`;
  const html = `
  <div style="font-family:Arial,Helvetica,sans-serif;max-width:480px;margin:0 auto;background:#070405;color:#F6EFE4;padding:32px 24px;border-radius:16px;border:1px solid #3A0309">
    <p style="letter-spacing:2px;font-size:12px;color:#E9C77B;margin:0 0 6px">MAGA GALA · CAPODANNO 31.12</p>
    <h1 style="font-family:Georgia,'Times New Roman',serif;font-weight:normal;font-size:26px;margin:0 0 18px;color:#F6EFE4">Il tuo QR d'ingresso</h1>${testo}
    <p style="margin:0 0 22px">
      <a href="${wa}" style="display:inline-block;background:#E0182B;color:#ffffff;text-decoration:none;font-weight:bold;padding:13px 22px;border-radius:999px">Scrivici su WhatsApp</a>
    </p>

    <div style="background:#1a0d0f;border:1px solid #8E0B16;border-radius:14px;padding:20px;text-align:center">
      <img src="${qrImageUrl}" width="220" height="220" alt="QR d'ingresso" style="display:block;margin:0 auto 16px;border-radius:8px" />
      <p style="font-size:12px;color:#c9bcae;margin:0 0 4px">Richiesta a nome di</p>
      <p style="font-size:16px;color:#F6EFE4;font-weight:bold;margin:0">${esc(row.nome)} ${esc(row.cognome)}</p>
    </div>

    <p style="font-size:13px;color:#c9bcae;line-height:1.6;margin:20px 0 0">
      Il QR vale per una sola persona e una sola volta: non condividerlo. Ingresso solo per maggiorenni.
      Biglietti ufficiali online solo su Posto Riservato.
    </p>
  </div>`;
  return { subject: "Il tuo QR per il Maga Gala (pagamento in contanti)", html };
}

function emailHalloween(row: any, qrImageUrl: string) {
  const html = `
  <div style="font-family:Arial,Helvetica,sans-serif;max-width:480px;margin:0 auto;background:#17101F;color:#ECE6DD;padding:32px 24px;border-radius:20px">
    <p style="text-transform:uppercase;letter-spacing:3px;font-size:11px;color:#D8B66B;margin:0 0 6px">Halloween in Villa · Pagamento in contanti</p>
    <h1 style="font-size:22px;margin:0 0 18px;color:#fff">Il tuo QR d'ingresso</h1>
    <p style="font-size:14px;line-height:1.6;margin:0 0 20px">
      Ciao <strong>${esc(row.nome)}</strong>, abbiamo ricevuto la tua richiesta. Ecco il QR che dovrai mostrare
      all'ingresso: <strong>non è ancora attivo</strong> — lo staff lo abiliterà non appena
      completerai il pagamento in contanti con noi. Ti ricontattiamo a breve per definire l'importo e le modalità.
    </p>
    <div style="background:#1F1730;border:1px solid rgba(255,255,255,0.09);border-radius:16px;padding:20px;text-align:center">
      <img src="${qrImageUrl}" width="220" height="220" alt="QR ingresso" style="display:block;margin:0 auto 16px;border-radius:8px" />
      <p style="font-size:11px;color:#9A91A8;margin:0 0 4px;text-transform:uppercase;letter-spacing:1px">Richiesta</p>
      <p style="font-size:15px;color:#fff;font-weight:bold;margin:0">${esc(row.nome)} ${esc(row.cognome)}</p>
    </div>
    <p style="font-size:11px;color:#9A91A8;line-height:1.6;margin:20px 0 0">
      Questo QR è legato a questa richiesta e valido una sola volta: non condividerlo. Conservalo, ti servirà
      per entrare una volta che il pagamento sarà confermato.
    </p>
  </div>`;
  return { subject: "Il tuo QR per Halloween in Villa (pagamento in contanti)", html };
}

Deno.serve(async (req: Request) => {
  if (req.headers.get("x-webhook-secret") !== WEBHOOK_SECRET) {
    return new Response("unauthorized", { status: 401 });
  }

  const payload = await req.json();
  const row = payload.record;
  if (!row || !row.email || !row.qr_token) {
    return new Response("missing fields", { status: 400 });
  }

  const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=360x360&color=241009&bgcolor=ffffff&data=${
    encodeURIComponent(row.qr_token)
  }`;

  const email = row.serata === "halloween-2026"
    ? emailHalloween(row, qrImageUrl)
    : emailGala(row, qrImageUrl);

  const res = await inviaEmail(row.email, email.subject, email.html);
  if (!res.ok) {
    const errText = await res.text();
    return new Response(`resend error (cliente): ${errText}`, { status: 500 });
  }

  return new Response("ok", { status: 200 });
});
