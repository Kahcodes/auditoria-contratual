import { AppController } from './app.controller.js';

it('expõe apenas o estado do processo', () => {
  expect(new AppController().health()).toEqual({ status: 'ok' });
});
