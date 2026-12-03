const SRC = `${import.meta.env.BASE_URL}marca/lbk-system-horizontal.webp`;

/** Logo LBK System (versão horizontal para fundo escuro). */
export function Logo() {
  return (
    <span className="logo">
      <img src={SRC} alt="LBK System" width={720} height={182} decoding="async" />
    </span>
  );
}
