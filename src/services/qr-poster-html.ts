import QRCode from 'qrcode';

export interface QrPosterHtmlParams {
  academyName: string;
  academyLogoSrc?: string | null;
  qrPayload: string;
  windowBeforeMin: number;
  windowAfterMin: number;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildQrSvgMarkup(payload: string): string {
  const qr = QRCode.create(payload, { errorCorrectionLevel: 'M' });
  const count = qr.modules.size;
  const quietZone = 2;
  const viewBoxSize = count + quietZone * 2;

  const rects: string[] = [];
  for (let row = 0; row < count; row++) {
    for (let col = 0; col < count; col++) {
      if (qr.modules.get(row, col)) {
        rects.push(
          `<rect x="${col + quietZone}" y="${row + quietZone}" width="1" height="1" fill="#11151C"/>`,
        );
      }
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${viewBoxSize} ${viewBoxSize}" width="320" height="320" shape-rendering="crispEdges"><rect width="${viewBoxSize}" height="${viewBoxSize}" fill="#FFFFFF"/>${rects.join('')}</svg>`;
}

function getAcademyInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return 'SB';
  }
  return parts
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
}

export function buildQrPosterHtml({
  academyName,
  academyLogoSrc,
  qrPayload,
  windowBeforeMin,
  windowAfterMin,
}: QrPosterHtmlParams): string {
  const safeName = escapeHtml(academyName);
  const initials = escapeHtml(getAcademyInitials(academyName));
  const qrSvg = buildQrSvgMarkup(qrPayload);

  const logoBlock = academyLogoSrc
    ? `<div class="logo-wrap"><img class="logo-img" src="${escapeHtml(academyLogoSrc)}" alt="Logo ${safeName}" /></div>`
    : `<div class="logo-fallback">${initials}</div>`;

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>QR Code Check-in — ${safeName}</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 14mm;
    }
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      background: #FFFFFF;
      color: #11151C;
      padding: 12px;
    }
    .poster {
      border: 2px solid #E2E8F0;
      border-radius: 24px;
      overflow: hidden;
      max-width: 720px;
      margin: 0 auto;
      background: #FFFFFF;
    }
    .accent-bar {
      height: 12px;
      background: #E11D48;
    }
    .header {
      text-align: center;
      padding: 36px 32px 24px;
      border-bottom: 1px solid #EEF1F5;
    }
    .logo-wrap {
      width: 112px;
      height: 112px;
      border-radius: 24px;
      overflow: hidden;
      margin: 0 auto 18px;
      border: 2px solid #E2E8F0;
      background: #F8FAFC;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .logo-img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    .logo-fallback {
      width: 96px;
      height: 96px;
      border-radius: 24px;
      margin: 0 auto 18px;
      background: #11151C;
      color: #FFFFFF;
      font-size: 36px;
      font-weight: 800;
      display: flex;
      align-items: center;
      justify-content: center;
      letter-spacing: 1px;
    }
    .eyebrow {
      display: inline-block;
      background: #FFF1F2;
      color: #BE123C;
      font-size: 12px;
      font-weight: 800;
      letter-spacing: 1.4px;
      text-transform: uppercase;
      padding: 6px 14px;
      border-radius: 999px;
      margin-bottom: 12px;
    }
    .academy-name {
      font-size: 32px;
      font-weight: 800;
      color: #11151C;
      line-height: 1.15;
    }
    .subtitle {
      font-size: 16px;
      color: #525E70;
      margin-top: 8px;
    }
    .qr-section {
      padding: 36px 32px 28px;
      text-align: center;
    }
    .qr-box {
      display: inline-block;
      padding: 20px;
      border: 3px solid #11151C;
      border-radius: 20px;
      background: #FFFFFF;
    }
    .steps {
      display: flex;
      gap: 14px;
      padding: 0 32px 32px;
      justify-content: space-between;
    }
    .step {
      flex: 1;
      background: #F7F8FA;
      border: 1px solid #E2E8F0;
      border-radius: 14px;
      padding: 14px 12px;
      text-align: center;
    }
    .step-num {
      width: 28px;
      height: 28px;
      border-radius: 999px;
      background: #E11D48;
      color: #FFFFFF;
      font-size: 14px;
      font-weight: 800;
      line-height: 28px;
      margin: 0 auto 8px;
    }
    .step-text {
      font-size: 13px;
      color: #334155;
      line-height: 1.35;
      font-weight: 600;
    }
    .footer {
      background: #F7F8FA;
      border-top: 1px solid #E2E8F0;
      padding: 18px 32px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 12px;
      color: #64748B;
    }
    .brand {
      font-weight: 800;
      color: #11151C;
      letter-spacing: 0.4px;
    }
  </style>
</head>
<body>
  <div class="poster">
    <div class="accent-bar"></div>
    <div class="header">
      ${logoBlock}
      <div class="eyebrow">Check-in no Tatame</div>
      <h1 class="academy-name">${safeName}</h1>
      <p class="subtitle">Escaneie este QR Code pelo app Shuhari BJJ para registrar sua presença</p>
    </div>

    <div class="qr-section">
      <div class="qr-box">
        ${qrSvg}
      </div>
    </div>

    <div class="steps">
      <div class="step">
        <div class="step-num">1</div>
        <div class="step-text">Abra o app Shuhari BJJ na tela inicial</div>
      </div>
      <div class="step">
        <div class="step-num">2</div>
        <div class="step-text">Toque em “Ler QR do tatame”</div>
      </div>
      <div class="step">
        <div class="step-num">3</div>
        <div class="step-text">Aponte a câmera e confirme sua presença</div>
      </div>
    </div>

    <div class="footer">
      <span>Check-in liberado de ${windowBeforeMin} min antes até ${windowAfterMin} min após a aula</span>
      <span class="brand">SHUHARI BJJ • OSS!</span>
    </div>
  </div>
</body>
</html>`;
}
