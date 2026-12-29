// Supabase Edge Function — scattata a ogni nuova riga in `saltafila` (modulo sulla
// pagina del Maga Gala, tramite la funzione richiedi_saltafila). Manda al cliente
// il QR saltafila Magaverse, NON ancora attivo: lo staff lo attiva dal pannello
// (scheda Saltafila) quando riceve il pagamento. Al bar lo scanner lo riconosce
// con valida_saltafila; all'ingresso non vale come biglietto.
// Se la riga nasce già con stato 'attivo' (inserita dallo staff per chi ha pagato),
// l'email dice che il pagamento è ricevuto e il QR è attivo.
//
// Deploy: supabase functions deploy invia-email-saltafila --no-verify-jwt
// Webhook: trigger "invia-email-saltafila" su public.saltafila (insert), stesso
// header x-webhook-secret = WEBHOOK_SECRET dei contanti.

// deno-lint-ignore-file no-explicit-any

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY")!;
const WEBHOOK_SECRET = Deno.env.get("WEBHOOK_SECRET")!;
const FROM_EMAIL = "Magaverse <noreply@magaverse.it>";

// I dati arrivano dal modulo pubblico: mai metterli nell'HTML senza escape.
function esc(v: unknown): string {
  return String(v ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!)
  );
}

function email(row: any, qr: string) {
  const testo = row.stato === "attivo"
    ? `
    <p style="font-size:15px;line-height:1.6;margin:0 0 14px">
      Ciao <strong>${esc(row.nome)}</strong>, abbiamo ricevuto il pagamento del tuo saltafila per il Maga Gala:
      una fila dedicata al bar per tutta la notte.
    </p>
    <p style="font-size:15px;line-height:1.6;margin:0 0 20px">
      Qui sotto c'è il tuo QR Magaverse: <strong>è già attivo</strong>. Al bar basta mostrarlo.
    </p>`
    : `
    <p style="font-size:15px;line-height:1.6;margin:0 0 14px">
      Ciao <strong>${esc(row.nome)}</strong>, abbiamo ricevuto la tua richiesta per il saltafila del Maga Gala:
      una fila dedicata al bar per tutta la notte, a 20 € in prevendita.
    </p>
    <p style="font-size:15px;line-height:1.6;margin:0 0 20px">
      Qui sotto c'è il tuo QR Magaverse: <strong>non è ancora attivo</strong>. Ti contattiamo noi per il pagamento
      e, appena lo riceviamo, lo attiviamo. Poi al bar basta mostrarlo.
    </p>`;
  const html = `
  <div style="font-family:Arial,Helvetica,sans-serif;max-width:480px;margin:0 auto;background:#070405;color:#F6EFE4;padding:32px 24px;border-radius:16px;border:1px solid #3A0309">
    <p style="letter-spacing:2px;font-size:12px;color:#E9C77B;margin:0 0 6px">MAGAVERSE · MAGA GALA 31.12</p>
    <h1 style="font-family:Georgia,'Times New Roman',serif;font-weight:normal;font-size:26px;margin:0 0 18px;color:#F6EFE4">Il tuo saltafila</h1>${testo}
    <div style="background:#1a0d0f;border:1px solid #8E0B16;border-radius:14px;padding:20px;text-align:center">
      <img src="${qr}" width="220" height="220" alt="QR saltafila" style="display:block;margin:0 auto 16px;border-radius:8px" />
      <p style="font-size:12px;color:#c9bcae;margin:0 0 4px">Saltafila a nome di</p>
      <p style="font-size:16px;color:#F6EFE4;font-weight:bold;margin:0">${esc(row.nome)} ${esc(row.cognome)}</p>
    </div>
    <p style="font-size:13px;color:#c9bcae;line-height:1.6;margin:20px 0 0">
      Il saltafila è personale e non è un biglietto d'ingresso. Durante la serata costa 30 €.
      Il Maga Gala è solo per maggiorenni.
    </p>
  </div>`;
  return { subject: "Il tuo saltafila per il Maga Gala", html };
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
  const qr = `https://api.qrserver.com/v1/create-qr-code/?size=360x360&color=241009&bgcolor=ffffff&data=${
    encodeURIComponent(row.qr_token)
  }`;
  const e = email(row, qr);
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: FROM_EMAIL, to: row.email, subject: e.subject, html: e.html }),
  });
  if (!res.ok) return new Response(`resend error: ${await res.text()}`, { status: 500 });
  return new Response("ok", { status: 200 });
});
