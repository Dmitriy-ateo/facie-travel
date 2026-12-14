/**
 * Branded Facie Travel transactional email templates (HTML + plain-text).
 * Table-based inline-styled markup for Gmail, Apple Mail, iOS Mail, and Outlook.
 * All dynamic inputs are strictly HTML-escaped and URL-validated.
 */

export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

const DEFAULT_APP_URL = "https://facie.name";

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function sanitizeSubject(value: string): string {
  return value.replace(/[\r\n]+/g, " ").replace(/\s+/g, " ").trim();
}

function sanitizeHttpUrl(rawUrl: string, fallback = DEFAULT_APP_URL): string {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
    return fallback;
  } catch {
    return fallback;
  }
}

export type EmailLocale = "en" | "uk";

function renderEmailShell(args: {
  preheader: string;
  badgeText: string;
  bodyHtml: string;
  footerNote: string;
  appUrl?: string;
  year?: number;
  locale?: EmailLocale;
}): string {
  const lang: EmailLocale = args.locale === "uk" ? "uk" : "en";
  const baseUrl = sanitizeHttpUrl(args.appUrl || DEFAULT_APP_URL).replace(/\/$/, "");
  const logoUrl = `${baseUrl}/brand/facie_logo_hd_transparent.png`;
  const copyrightYear = args.year ?? new Date().getUTCFullYear();
  const trustLine =
    lang === "uk"
      ? "&#128274; Некастодіально &middot; Приватні бюджети доступні лише вам і ШІ"
      : "&#128274; Non-custodial &middot; Private budgets stay strictly Self + AI only";

  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="color-scheme" content="light" />
  <meta name="supported-color-schemes" content="light" />
  <title>Facie Travel</title>
</head>
<body style="margin:0;padding:0;background-color:#f4f8f7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#161d1d;-webkit-font-smoothing:antialiased;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">${escapeHtml(args.preheader)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f4f8f7;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;background-color:#ffffff;border-radius:24px;overflow:hidden;border:1px solid #dfd8ca;box-shadow:0 12px 36px rgba(22,29,29,0.06);">
          <!-- Top Mediterranean brand accent strip -->
          <tr>
            <td style="height:5px;background:linear-gradient(90deg,#a13e27 0%,#e47054 50%,#006b5d 100%);background-color:#a13e27;font-size:0;line-height:0;">&nbsp;</td>
          </tr>
          <!-- Header -->
          <tr>
            <td style="padding:28px 32px 20px 32px;border-bottom:1px solid #eef5f4;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td align="left" valign="middle">
                    <a href="${escapeHtml(baseUrl)}" style="text-decoration:none;display:inline-block;">
                      <img src="${escapeHtml(logoUrl)}" alt="Facie Travel" height="32" style="display:block;height:32px;width:auto;border:0;" />
                    </a>
                  </td>
                  <td align="right" valign="middle">
                    <span style="display:inline-block;padding:5px 12px;border-radius:999px;background-color:#efe9dd;color:#57423d;font-size:11px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;">
                      ${escapeHtml(args.badgeText)}
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <!-- Main Body -->
          <tr>
            <td style="padding:32px 32px 28px 32px;">
              ${args.bodyHtml}
            </td>
          </tr>
          <!-- Privacy & Trust Footer -->
          <tr>
            <td style="padding:20px 32px 26px 32px;background-color:#f7f3ec;border-top:1px solid #ece5d8;">
              <p style="margin:0 0 8px 0;font-size:12px;line-height:1.5;color:#006b5d;font-weight:600;">
                ${trustLine}
              </p>
              <p style="margin:0;font-size:12px;line-height:1.5;color:#57423d;">
                ${escapeHtml(args.footerNote)}
              </p>
            </td>
          </tr>
        </table>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;margin-top:16px;">
          <tr>
            <td align="center" style="font-size:11px;line-height:1.5;color:#8a726c;">
              &copy; ${copyrightYear} Facie Travel &middot; <a href="${escapeHtml(baseUrl)}" style="color:#006b5d;text-decoration:none;font-weight:600;">facie.name</a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

/**
 * 1. Passwordless 6-Digit Email OTP Sign-In Template
 */
export function renderOtpVerificationEmail(args: {
  token: string;
  email?: string;
  expiresMinutes?: number;
  appUrl?: string;
  locale?: EmailLocale;
}): RenderedEmail {
  const safeToken = args.token.trim();
  const expires = args.expiresMinutes ?? 15;
  const isUk = args.locale === "uk";

  const copy = isUk
    ? {
        heading: "Ваш код підтвердження входу",
        lead: "Введіть цей 6-значний код у Facie Travel, щоб підтвердити email і продовжити планування подорожі.",
        codeLabel: "Одноразовий код підтвердження",
        expiresLabel: `Дійсний ${expires} хв`,
        ignore: "Не запитували цей код? Просто проігноруйте лист — жодних змін в акаунті не відбулося.",
        preheader: `Ваш код підтвердження Facie Travel: ${safeToken} (дійсний ${expires} хв).`,
        badge: "Код входу",
        footer: args.email
          ? `Надіслано на ${args.email} для входу без пароля у Facie Travel.`
          : "Надіслано для входу без пароля у Facie Travel.",
        subject: `${safeToken} — ваш код підтвердження Facie Travel`,
        textLine1: `Ваш код підтвердження Facie Travel: ${safeToken}`,
        textLine2: `Введіть цей 6-значний код у Facie Travel. Код дійсний ${expires} хв.`,
        textIgnore: "Не запитували цей код? Просто проігноруйте цей лист.",
      }
    : {
        heading: "Your sign-in verification code",
        lead: "Enter this 6-digit code in Facie Travel to verify your email and continue planning your group trip.",
        codeLabel: "One-Time Verification Code",
        expiresLabel: `Expires in ${expires} minutes`,
        ignore:
          "Didn&apos;t request this code? You can safely ignore this email &mdash; no account changes were made.",
        preheader: `Your Facie Travel verification code is ${safeToken} (expires in ${expires} minutes).`,
        badge: "Sign-In Code",
        footer: args.email
          ? `Sent to ${args.email} for passwordless sign-in on Facie Travel.`
          : "Sent for passwordless sign-in on Facie Travel.",
        subject: `${safeToken} is your Facie Travel verification code`,
        textLine1: `Your Facie Travel verification code is: ${safeToken}`,
        textLine2: `Enter this 6-digit code in Facie Travel to verify your email. It expires in ${expires} minutes.`,
        textIgnore: "Didn't request this code? You can safely ignore this email.",
      };

  const bodyHtml = `
    <h1 style="margin:0 0 10px 0;font-size:24px;line-height:1.25;font-weight:800;color:#161d1d;letter-spacing:-0.02em;">
      ${copy.heading}
    </h1>
    <p style="margin:0 0 24px 0;font-size:15px;line-height:1.6;color:#57423d;">
      ${copy.lead}
    </p>

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f7f3ec;border:1px solid #dfd8ca;border-radius:18px;margin-bottom:24px;">
      <tr>
        <td align="center" style="padding:26px 20px;">
          <div style="font-size:11px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:#8a726c;margin-bottom:10px;">
            ${copy.codeLabel}
          </div>
          <div style="font-family:'SFMono-Regular',Menlo,Monaco,Consolas,monospace;font-size:36px;line-height:1.1;font-weight:800;letter-spacing:0.25em;color:#a13e27;">
            ${escapeHtml(safeToken)}
          </div>
          <div style="margin-top:14px;">
            <span style="display:inline-block;padding:4px 12px;border-radius:999px;background-color:#ffffff;border:1px solid #dfd8ca;font-size:12px;font-weight:600;color:#006b5d;">
              ${copy.expiresLabel}
            </span>
          </div>
        </td>
      </tr>
    </table>

    <p style="margin:0;font-size:13px;line-height:1.6;color:#57423d;">
      ${copy.ignore}
    </p>`;

  const html = renderEmailShell({
    preheader: copy.preheader,
    badgeText: copy.badge,
    bodyHtml,
    footerNote: copy.footer,
    appUrl: args.appUrl,
    locale: args.locale,
  });

  const text = [
    copy.textLine1,
    "",
    copy.textLine2,
    "",
    copy.textIgnore,
    "",
    "— Facie Travel (https://facie.name)",
  ].join("\n");

  return {
    subject: sanitizeSubject(copy.subject),
    html,
    text,
  };
}

/**
 * 2. Group Trip Room Invitation Template (60-Second Alignment)
 */
export function renderTripInviteEmail(args: {
  hostName: string;
  tripTitle: string;
  dateRangeLabel: string;
  inviteUrl: string;
  destinationNames?: string[];
  appUrl?: string;
}): RenderedEmail {
  const safeHost = args.hostName.trim() || "Your friend";
  const safeTitle = args.tripTitle.trim() || "a group trip";
  const safeUrl = sanitizeHttpUrl(args.inviteUrl);
  const destinations = (args.destinationNames ?? []).slice(0, 4);

  const destPillsHtml =
    destinations.length > 0
      ? `<div style="margin:16px 0 0 0;">
          ${destinations
            .map(
              (name) =>
                `<span style="display:inline-block;margin:0 6px 6px 0;padding:5px 12px;border-radius:999px;background-color:#ffffff;border:1px solid #dfd8ca;font-size:12px;font-weight:600;color:#161d1d;">${escapeHtml(name)}</span>`
            )
            .join("")}
        </div>`
      : "";

  const bodyHtml = `
    <h1 style="margin:0 0 10px 0;font-size:24px;line-height:1.25;font-weight:800;color:#161d1d;letter-spacing:-0.02em;">
      ${escapeHtml(safeHost)} invited you to ${escapeHtml(safeTitle)}
    </h1>
    <p style="margin:0 0 22px 0;font-size:15px;line-height:1.6;color:#57423d;">
      Take 60 seconds to pick your dates, vote on destinations, and lock in your private budget comfort cap &mdash; no app download required.
    </p>

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f7f3ec;border:1px solid #dfd8ca;border-radius:18px;margin-bottom:24px;">
      <tr>
        <td style="padding:20px 22px;">
          <div style="font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#a13e27;margin-bottom:6px;">
            Trip Snapshot
          </div>
          <div style="font-size:17px;font-weight:700;color:#161d1d;">
            ${escapeHtml(safeTitle)}
          </div>
          <div style="font-size:13px;color:#57423d;margin-top:4px;">
            ${escapeHtml(args.dateRangeLabel)}
          </div>
          ${destPillsHtml}
        </td>
      </tr>
    </table>

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-bottom:20px;">
      <tr>
        <td align="center">
          <a href="${escapeHtml(safeUrl)}" style="display:inline-block;padding:14px 28px;border-radius:14px;background-color:#a13e27;color:#ffffff;font-size:14px;font-weight:700;text-decoration:none;">
            Start 60-Second Alignment &rarr;
          </a>
        </td>
      </tr>
    </table>

    <p style="margin:0;font-size:12px;line-height:1.5;color:#8a726c;text-align:center;">
      Or copy this link: <a href="${escapeHtml(safeUrl)}" style="color:#006b5d;text-decoration:underline;word-break:break-all;">${escapeHtml(safeUrl)}</a>
    </p>`;

  const html = renderEmailShell({
    preheader: `${safeHost} invited you to ${safeTitle} (${args.dateRangeLabel}). Align dates & budget in 60 seconds.`,
    badgeText: "Trip Invite",
    bodyHtml,
    footerNote: `You received this invite because ${safeHost} shared a Facie Travel planning room with you.`,
    appUrl: args.appUrl,
  });

  const text = [
    `${safeHost} invited you to ${safeTitle}!`,
    `Dates: ${args.dateRangeLabel}`,
    destinations.length > 0 ? `Shortlist: ${destinations.join(", ")}` : "",
    "",
    `Tap your dates, favorite places, and private budget cap in 60 seconds:`,
    safeUrl,
    "",
    "Your private budget stays strictly Self + AI only.",
  ]
    .filter(Boolean)
    .join("\n");

  return {
    subject: sanitizeSubject(`${safeHost} invited you to ${safeTitle}`),
    html,
    text,
  };
}

/**
 * 3. Non-Custodial Peer-to-Peer Settlement Reminder Template
 */
export function renderSettlementReminderEmail(args: {
  debtorName: string;
  creditorName: string;
  amountFormatted: string;
  tripTitle: string;
  payUrl: string;
  appUrl?: string;
}): RenderedEmail {
  const safeUrl = sanitizeHttpUrl(args.payUrl);

  const bodyHtml = `
    <h1 style="margin:0 0 10px 0;font-size:24px;line-height:1.25;font-weight:800;color:#161d1d;letter-spacing:-0.02em;">
      Settle up for ${escapeHtml(args.tripTitle)}
    </h1>
    <p style="margin:0 0 22px 0;font-size:15px;line-height:1.6;color:#57423d;">
      Hi ${escapeHtml(args.debtorName)}, Facie simplified your group&apos;s shared expenses into a single direct transfer.
    </p>

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f7f3ec;border:1px solid #dfd8ca;border-radius:18px;margin-bottom:24px;">
      <tr>
        <td align="center" style="padding:22px 20px;">
          <div style="font-size:12px;font-weight:600;color:#57423d;margin-bottom:6px;">
            Transfer to <strong style="color:#161d1d;">${escapeHtml(args.creditorName)}</strong>
          </div>
          <div style="font-size:32px;font-weight:800;color:#006b5d;letter-spacing:-0.02em;">
            ${escapeHtml(args.amountFormatted)}
          </div>
        </td>
      </tr>
    </table>

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-bottom:18px;">
      <tr>
        <td align="center">
          <a href="${escapeHtml(safeUrl)}" style="display:inline-block;padding:14px 28px;border-radius:14px;background-color:#006b5d;color:#ffffff;font-size:14px;font-weight:700;text-decoration:none;">
            Open Payment Link &rarr;
          </a>
        </td>
      </tr>
    </table>

    <p style="margin:0;font-size:12px;line-height:1.6;color:#57423d;text-align:center;">
      Facie never holds funds &mdash; you pay ${escapeHtml(args.creditorName)} directly in your preferred payment app, then mark it sent.
    </p>`;

  const html = renderEmailShell({
    preheader: `Settle ${args.amountFormatted} with ${args.creditorName} for ${args.tripTitle}.`,
    badgeText: "Settle Up",
    bodyHtml,
    footerNote: `Sent from your shared expense ledger for ${args.tripTitle} on Facie Travel.`,
    appUrl: args.appUrl,
  });

  const text = [
    `Hi ${args.debtorName},`,
    "",
    `Your simplified balance for ${args.tripTitle}: ${args.amountFormatted} to ${args.creditorName}.`,
    `Open direct payment link: ${safeUrl}`,
    "",
    "Facie is non-custodial and never holds user funds.",
  ].join("\n");

  return {
    subject: sanitizeSubject(`Settle ${args.amountFormatted} with ${args.creditorName} · ${args.tripTitle}`),
    html,
    text,
  };
}
