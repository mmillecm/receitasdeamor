import styles from "./whatsapp-button.module.css";
import Image from "next/image";

const whatsappUrl =
  "https://wa.me/5519981236432?text=Olá!%20Vim%20pelo%20cardápio%20da%20Receitas%20de%20Amor%20e%20gostaria%20de%20fazer%20um%20pedido.";

export default function WhatsAppButton() {
  return (
    <a
      href={whatsappUrl}
      target="_blank"
      rel="noopener noreferrer"
      className={styles.button}
      aria-label="Fale conosco no WhatsApp"
      title="Fale conosco no WhatsApp"
    >
      <Image
        src="/whatsapp.svg"
        alt="Descrição"
        width={40}
        height={30}
      />
    </a>
  );
}
