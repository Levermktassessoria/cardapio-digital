/** @type {import('next').NextConfig} */
const nextConfig = {
  // pdfkit (geração do PDF dos QR codes) depende de fontkit/unicode-properties,
  // que quebram quando o webpack tenta empacotá-los — rodam melhor como
  // require() nativo do Node em runtime.
  experimental: {
    serverComponentsExternalPackages: ["pdfkit", "fontkit"],
  },
};

export default nextConfig;
