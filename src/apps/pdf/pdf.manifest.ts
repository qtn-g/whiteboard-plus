import { createElement } from '@jadis/core';

import { PDF_APP_ID, PDF_ICON } from './pdf.constants';
import { WbPdfApp } from './pdf-app';

import type { AppManifest } from '../../types/app.types';

export const pdfApp: AppManifest = {
  create: (context) => createElement(WbPdfApp, { props: { appContext: context } }),
  descriptionKey: 'apps.pdf.description',
  icon: PDF_ICON,
  id: PDF_APP_ID,
  titleKey: 'apps.pdf.title',
};
