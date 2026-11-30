import { zodResolver } from '@hookform/resolvers/zod'
import { createContext, ReactElement, ReactNode, useContext } from 'react'
import {
  Controller,
  DefaultValues,
  FieldPath,
  FieldValues,
  FormProvider,
  Mode,
  Resolver,
  useForm,
  useFormContext,
} from 'react-hook-form'
import { z } from 'zod'

/**
 * Infraestrutura de formulários do app usando `react-hook-form` + `zod`.
 *
 * Como funciona na prática:
 * 1. `<Form>` recebe o esquema de validação (`schema`), os valores iniciais e `onSubmit`.
 * 2. `<FormField>` conecta cada campo do formulário (ex.: `<TextInput>`) ao `react-hook-form`.
 * 3. `useFormSubmit()` permite que qualquer botão dentro de `<Form>` dispare a validação e o envio.
 */

// Context interno que repassa a função de envio (`handleSubmit`) para botões filhos
const FormSubmitContext = createContext<(() => void) | undefined>(undefined)

/** Propriedades do container `<Form>`. */
export interface FormProps<TFieldValues extends FieldValues> {
  /** Regras de validação definidas com Zod (mensagens de erro vêm daqui). */
  schema: z.ZodType<TFieldValues>
  /** Valores iniciais de cada campo ao abrir a tela. */
  defaultValues: DefaultValues<TFieldValues>
  /** Função chamada somente quando todos os campos passarem na validação do `schema`. */
  onSubmit: (data: TFieldValues) => void | Promise<void>
  /** Quando validar os campos. `onTouched`: ao sair do campo e, depois disso, a cada digitação. */
  mode?: Mode
  /** Campos e botões renderizados dentro do formulário. */
  children: ReactNode
}

/**
 * Container que inicializa o `react-hook-form` com validação Zod e compartilha
 * o estado e a ação de envio (`useFormSubmit`) com todos os componentes filhos.
 */
export function Form<TFieldValues extends FieldValues>({
  schema,
  defaultValues,
  onSubmit,
  mode = 'onSubmit',
  children,
}: FormProps<TFieldValues>) {
  // `useForm` gerencia valores, erros e envio sem re-renderizar a tela inteira a cada tecla
  const methods = useForm<TFieldValues>({
    // `zodResolver` traduz os erros do schema Zod para o formato esperado pelo react-hook-form
    resolver: zodResolver(schema as never) as Resolver<TFieldValues>,
    defaultValues,
    mode,
  })

  return (
    // `FormProvider` disponibiliza `control`, `errors` etc. para qualquer `<FormField>` filho
    <FormProvider {...methods}>
      {/* `methods.handleSubmit(onSubmit)` valida o schema antes de chamar `onSubmit(data)` */}
      <FormSubmitContext.Provider value={() => { methods.handleSubmit(onSubmit)() }}>
        {children}
      </FormSubmitContext.Provider>
    </FormProvider>
  )
}

/**
 * Hook que devolve a função de envio do `<Form>` mais próximo.
 * Útil em botões de submit para não precisar passar `onSubmit` manualmente por props.
 */
export function useFormSubmit(): () => void {
  const submit = useContext(FormSubmitContext)
  if (!submit) {
    throw new Error('useFormSubmit must be used within a Form')
  }

  return submit
}

/** Propriedades entregues por `<FormField>` para a função filha renderizar o input. */
export interface FormFieldRenderProps {
  /** Valor atual do campo convertido para string. */
  value: string
  /** Atualiza o valor do campo no formulário. */
  onChange: (value: string) => void
  /** Avisa o formulário que o usuário saiu do campo (importante para `mode: 'onTouched'`). */
  onBlur: () => void
  /** Mensagem de erro vinda do Zod para este campo, se houver. */
  error?: string
}

/** Propriedades aceitas por `<FormField>`. */
export interface FormFieldProps<TFieldValues extends FieldValues> {
  /** Nome exato da propriedade no `schema` / `defaultValues` (com autocomplete do TypeScript). */
  name: FieldPath<TFieldValues>
  /** Função ("render prop") que recebe valor/erros e retorna o componente visual do campo. */
  children: (props: FormFieldRenderProps) => ReactElement
}

/**
 * Conecta um campo visual (como `<TextInput>` ou `<PasswordInput>`) ao `<Form>` pai.
 *
 * Exemplo:
 * ```tsx
 * <FormField name="email">
 *   {(field) => <TextInput label="E-mail" {...field} onChangeText={field.onChange} />}
 * </FormField>
 * ```
 */
export function FormField<TFieldValues extends FieldValues>({
  name,
  children,
}: FormFieldProps<TFieldValues>) {
  // Recupera o `control` registrado no `<FormProvider>` acima
  const { control } = useFormContext<TFieldValues>()

  return (
    // `<Controller>` é a ponte do react-hook-form para componentes customizados no React Native
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => children({
        value: String(field.value ?? ''),
        onChange: field.onChange,
        onBlur: field.onBlur,
        error: fieldState.error?.message,
      })}
    />
  )
}
