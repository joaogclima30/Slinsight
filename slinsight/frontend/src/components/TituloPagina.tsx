import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'

type Props = {
    children: ReactNode
    id?: string
    nivel?: 'h2' | 'h3'
    ativo?: boolean
    rolarAoFocar?: boolean
}

export default function TituloPagina({ children, id, nivel: Elemento = 'h3', ativo = true, rolarAoFocar = true }: Props) {
    const titulo = useRef<HTMLHeadingElement>(null)

    useEffect(() => {
        if (ativo) titulo.current?.focus({ preventScroll: !rolarAoFocar })
    }, [ativo, rolarAoFocar])

    return <Elemento id={id} ref={titulo} tabIndex={-1}>{children}</Elemento>
}
