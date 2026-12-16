import { useState } from "react"
import { EyeIcon, EyeOffIcon } from "lucide-react"

import { Input } from "@/components/ui/input"

/** Campo de senha com o botão de mostrar/esconder. */
export function SenhaInput({
  id,
  value,
  onChange,
  autoComplete,
  describedBy,
  autoFocus,
}: {
  id: string
  value: string
  onChange: (v: string) => void
  autoComplete: "current-password" | "new-password"
  describedBy?: string
  autoFocus?: boolean
}) {
  const [ver, setVer] = useState(false)
  return (
    <div className="relative">
      <Input
        id={id}
        type={ver ? "text" : "password"}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete={autoComplete}
        aria-describedby={describedBy}
        autoFocus={autoFocus}
        required
        className="h-12 pr-12 text-base"
      />
      <button
        type="button"
        onClick={() => setVer((v) => !v)}
        aria-label={ver ? "Esconder a senha" : "Mostrar a senha"}
        aria-pressed={ver}
        className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-lg text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        {ver ? <EyeOffIcon className="size-[1.1rem]" /> : <EyeIcon className="size-[1.1rem]" />}
      </button>
    </div>
  )
}
