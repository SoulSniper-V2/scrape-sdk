import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#dfe5ea" }}>
        <svg width="124" height="124" viewBox="0 0 24 24" fill="none" strokeWidth="2.15">
          <path stroke="#d3352c" d="M22 1.7H3.05V14.1H16.75V18.1H2" />
          <path stroke="#f2c327" d="M22 3.8H5.15V12H18.85V20.2H2" />
          <path stroke="#2b62c4" d="M22 5.9H7.25V9.9H20.95V22.3H2" />
        </svg>
      </div>
    ),
    { ...size }
  );
}
