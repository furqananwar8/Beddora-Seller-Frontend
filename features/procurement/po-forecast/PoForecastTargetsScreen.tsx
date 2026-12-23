'use client'

import React from 'react'
import { Container } from '@/components/layout'
import { PoForecastSettingsForm } from './PoForecastSettingsForm'

export const PoForecastTargetsScreen: React.FC = () => (
  <Container size="full" className="py-4 sm:py-8">
    <h1 className="mb-4 text-xl font-bold text-text-primary sm:text-2xl">PO Forecast targets</h1>
    <PoForecastSettingsForm />
  </Container>
)
