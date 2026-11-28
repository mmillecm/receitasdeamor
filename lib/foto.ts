import { supabase } from "./supabase";

/** Reduz a foto da câmera (vários MB) para um JPEG leve antes de enviar. */
export async function reduzirFoto(arquivo: File, lado = 1200, qualidade = 0.82): Promise<Blob> {
  const bmp = await createImageBitmap(arquivo);
  const escala = Math.min(1, lado / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * escala);
  canvas.height = Math.round(bmp.height * escala);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  return new Promise((ok, falha) =>
    canvas.toBlob((b) => (b ? ok(b) : falha(new Error("Não foi possível processar a foto."))), "image/jpeg", qualidade),
  );
}

/** Envia para o bucket público "fotos" e devolve a URL pública. */
export async function enviarFotoSabor(saborId: string, arquivo: File): Promise<string> {
  const blob = await reduzirFoto(arquivo);
  const caminho = `sabores/${saborId}-${Date.now()}.jpg`;
  const sb = supabase();
  const { error } = await sb.storage.from("fotos").upload(caminho, blob, {
    contentType: "image/jpeg",
    cacheControl: "31536000",
  });
  if (error) throw error;
  return sb.storage.from("fotos").getPublicUrl(caminho).data.publicUrl;
}
