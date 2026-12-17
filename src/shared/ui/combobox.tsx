import { Check, Plus } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { matchesSearch } from '@/shared/utils'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from './command'
import { Popover, PopoverContent, PopoverTrigger } from './popover'

export type ComboboxOption = {
  id: string
  /** Precisa ser único: também identifica a opção na busca. */
  label: string
  detail?: ReactNode
}

interface Props {
  options: ComboboxOption[]
  value: string | null
  onChange: (value: string) => void
  onCreateOption: (name: string) => void
  placeholder?: string
  /** Elemento que abre a lista. */
  children: ReactNode
}

export function Combobox({
  options,
  value,
  onChange,
  onCreateOption,
  placeholder,
  children,
}: Props) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')

  function handleOpenChange(isOpen: boolean) {
    setOpen(isOpen)
    if (!isOpen) setSearch('')
  }

  const newName = search.trim()
  const canCreate =
    newName !== '' &&
    !options.some((o) => o.label.toLowerCase() === newName.toLowerCase())

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent className="w-72 p-0">
        <Command
          filter={(label, query) => (matchesSearch(label, query) ? 1 : 0)}
        >
          <CommandInput
            value={search}
            onValueChange={setSearch}
            placeholder={placeholder}
          />
          <CommandList>
            <CommandEmpty>Nenhum jogador disponível.</CommandEmpty>
            <CommandGroup>
              {options.map((option) => (
                <CommandItem
                  key={option.id}
                  value={option.label}
                  onSelect={() => {
                    onChange(option.id)
                    handleOpenChange(false)
                  }}
                >
                  <span className="truncate">{option.label}</span>
                  {option.id === value && <Check className="text-hex-2" />}
                  <span className="ml-auto">{option.detail}</span>
                </CommandItem>
              ))}
            </CommandGroup>
            {canCreate && (
              <CommandGroup forceMount>
                <CommandItem
                  forceMount
                  value={`criar:${newName}`}
                  onSelect={() => {
                    onCreateOption(newName)
                    handleOpenChange(false)
                  }}
                >
                  <Plus />
                  <span className="truncate">Cadastrar "{newName}"</span>
                </CommandItem>
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
