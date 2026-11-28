/** Dados públicos da loja usados no catálogo. */

/** WhatsApp da loja (só dígitos, com DDI 55). */
export const WHATSAPP_LOJA = process.env.NEXT_PUBLIC_WHATSAPP_LOJA ?? "5519981236432";

export function linkPedido(produto: string, sabor: string): string {
  const texto = `Olá! Quero pedir: ${produto} ${sabor}`;
  return `https://wa.me/${WHATSAPP_LOJA}?text=${encodeURIComponent(texto)}`;
}

export const linkWhatsAppLoja = () =>
  `https://wa.me/${WHATSAPP_LOJA}?text=${encodeURIComponent("Olá! Vim pelo catálogo da Receitas de Amor e gostaria de fazer um pedido.")}`;

/**
 * Fotos do site. Coloque os arquivos em /public e preencha os caminhos
 * (ex.: "/destaque.jpg"). Enquanto estiver null, aparece um espaço decorado.
 */
export const FOTO_DESTAQUE: string | null = "/destaque.jpg";
export const FOTO_HISTORIA: string | null = "/historia.jpg";
