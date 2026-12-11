export function TruebillMarkSvg({ size = 34, className = "" }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 128 128"
      width={size}
      height={size}
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <circle cx="64" cy="64" r="61" fill="#FFFFFF" />
      <circle cx="64" cy="64" r="57" stroke="#0E2642" strokeWidth="5.5" />
      <circle cx="64" cy="64" r="49" stroke="#06A8EE" strokeWidth="3.8" />
      <path
        d="M29 36C29 33.2386 31.2386 31 34 31H69C71.7614 31 74 33.2386 74 36V43C74 45.7614 71.7614 48 69 48H58V92C58 94.7614 55.7614 97 53 97H49C46.2386 97 44 94.7614 44 92V48H34C31.2386 48 29 45.7614 29 43V36Z"
        fill="#0E2642"
      />
      <path
        d="M52 74L64 86L98 48"
        stroke="#FFFFFF"
        strokeWidth="20"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M52 74L64 86L98 48"
        stroke="#06A8EE"
        strokeWidth="13"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function TruebillBadgeSvg({ size = 84, className = "" }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 512 512"
      width={size}
      height={size}
      fill="none"
      className={className}
      role="img"
      aria-label="Truebill"
    >
      <circle cx="256" cy="256" r="244" fill="#FFFFFF" />
      <circle cx="256" cy="256" r="230" stroke="#0E2642" strokeWidth="14" />
      <circle cx="256" cy="256" r="209" stroke="#06A8EE" strokeWidth="10" />
      <path
        d="M156 130C156 123.373 161.373 118 168 118H264C270.627 118 276 123.373 276 130V149C276 155.627 270.627 161 264 161H235V256C235 262.627 229.627 268 223 268H209C202.373 268 197 262.627 197 256V161H168C161.373 161 156 155.627 156 149V130Z"
        fill="#0E2642"
      />
      <path
        d="M218 224L250 256L344 156"
        stroke="#FFFFFF"
        strokeWidth="52"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M218 224L250 256L344 156"
        stroke="#06A8EE"
        strokeWidth="34"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <text
        x="256"
        y="354"
        textAnchor="middle"
        fontFamily="'Poppins', 'Plus Jakarta Sans', 'Inter', 'Segoe UI', Arial, sans-serif"
        fontSize="72"
        fontWeight="800"
        letterSpacing="-1.5"
      >
        <tspan fill="#0E2642">True</tspan>
        <tspan fill="#06A8EE">bill</tspan>
      </text>
    </svg>
  );
}

export default TruebillMarkSvg;
