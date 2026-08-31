import { useEffect, useState } from "react";
import { healthApi } from "../features/health/api";

export function meta() {
  return [{ title: "Client" }];
}

export default function Home() {
  const [line, setLine] = useState("…");

  useEffect(() => {
    healthApi
      .check()
      .then((h) => setLine(`${h.service} ${h.status}`))
      .catch((err: unknown) =>
        setLine(err instanceof Error ? err.message : String(err)),
      );
  }, []);

  return (
    <>
      <h1>Client</h1>
      <p>{line}</p>
    </>
  );
}
