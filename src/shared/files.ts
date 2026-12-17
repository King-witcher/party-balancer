/** Abre o seletor de arquivos e devolve o conteúdo do arquivo escolhido. */
export function pickFile(accept: string): Promise<string> {
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = accept
  input.multiple = false

  return new Promise((resolve, reject) => {
    input.onchange = async () => {
      const file = input.files?.[0]
      if (!file) {
        reject(new Error('Nenhum arquivo selecionado'))
        return
      }
      try {
        resolve(await file.text())
      } catch (error) {
        reject(error)
      }
    }

    // Fechar o seletor sem escolher arquivo dispara "cancel", não "abort"
    input.addEventListener('cancel', () => {
      reject(new Error('Nenhum arquivo selecionado'))
    })

    document.body.appendChild(input)
    input.click()
    document.body.removeChild(input)
  })
}

/** Baixa `content` como um arquivo de texto. */
export function downloadFile(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/plain' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}
