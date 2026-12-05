import { expect, test } from '@playwright/test';

test.describe('smoke web MVP', () => {
  test('un visitante busca en Alcoy, aplica un filtro y abre un anuncio', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText('Un lugar para empezar tu etapa en Alcoy.', { exact: true }))
      .toBeVisible();
    await expect(page.getByLabel('Ciudad')).toHaveValue('Alcoy');

    await page.getByRole('link', { name: 'Ver todos' }).click();
    await expect(page.getByText('Filtros de búsqueda')).toBeVisible();
    await page.getByRole('button', { name: /Filtros de búsqueda/ }).click();
    await page.getByRole('button', { name: 'Habitación' }).last().click();
    await page.getByRole('button', { name: 'Aplicar filtros' }).click();

    await expect(page.getByText(/\d+ alojamientos encontrados/)).toBeVisible();
    await page
      .getByRole('link', { name: 'Ver Habitación luminosa junto a la universidad' })
      .last()
      .click();
    await expect(page.getByText('Consejo de seguridad')).toBeVisible();
    await expect(page.getByText('Ubicación aproximada', { exact: true })).toBeVisible();
    await expect(page.getByText(/Ubicación aproximada ·/)).toBeVisible();
  });

  test('el acceso anónimo al panel de administración es denegado', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText('Un lugar para empezar tu etapa en Alcoy.', { exact: true }))
      .toBeVisible();
    await page.evaluate(() => {
      window.history.pushState(null, '', '/admin');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });

    await expect(page.getByText('Acceso denegado', { exact: true })).toBeVisible();
    await expect(page.getByText('Métricas generales')).toHaveCount(0);
  });

  test('Comunidad valida los campos obligatorios del formulario de interés', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('tab', { name: 'Comunidad' }).click();
    await expect(page.getByText('Formulario de interés', { exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Enviar interés' }).click();

    await expect(page.getByText('Introduce tu nombre.')).toBeVisible();
    await expect(page.getByText('Introduce un correo electrónico válido.')).toBeVisible();
    await expect(
      page.getByText('Debes aceptar el uso de tus datos para recibir información.'),
    ).toBeVisible();
  });

  test('ofrece Google en acceso y registro, y exige aceptar términos al registrarse', async ({ page }) => {
    await page.goto('/login');
    await expect(page.getByRole('button', { name: 'Iniciar sesión con Google' })).toBeVisible();

    await page.goto('/register');
    const googleRegistrationButton = page.getByRole('button', { name: 'Continuar con Google' });
    await expect(googleRegistrationButton).toBeVisible();
    await googleRegistrationButton.click();

    await expect(
      page.getByText('Acepta las condiciones de uso y la política de privacidad para continuar.'),
    ).toBeVisible();
    await expect(page).toHaveURL(/\/register$/);
  });

  test('resuelve la ruta de retorno de Google', async ({ page }) => {
    await page.goto('/auth/callback?intent=register&role=student');
    await expect(page.getByText('No se pudo completar el acceso', { exact: true })).toBeVisible();
    await expect(page.getByText('Unmatched Route')).toHaveCount(0);
  });
});
