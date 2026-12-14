'use client'

import React from 'react'
import { Control, FieldPath, FieldValues, useController } from 'react-hook-form'
import { TextareaProps } from '@/design-system/inputs'
import { MentionTextarea } from './MentionTextarea'
import type { MentionScope } from '@/services/api/mentions.api'

interface MentionFieldProps<T extends FieldValues> extends Omit<TextareaProps, 'value' | 'onChange' | 'name'> {
  control: Control<T>
  name: FieldPath<T>
  scope: MentionScope
}

/**
 * A react-hook-form field that takes `@mentions`. The form holds the text only: the server reads the names out of the saved note
 * and tells the people who were not already mentioned in it.
 */
export function MentionField<T extends FieldValues>({ control, name, scope, ...props }: MentionFieldProps<T>) {
  const { field } = useController({ control, name })
  return <MentionTextarea {...props} scope={scope} ref={field.ref} onBlur={field.onBlur} value={(field.value as string | null | undefined) ?? ''} onChange={(text) => field.onChange(text)} />
}
