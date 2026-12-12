import { Router } from 'express';
import { login } from '../controllers/users';
import { NotFoundError } from '../errors/not-found-error';
import { auth } from '../middlewares/auth';
import { signInValidator } from '../middlewares/validators/userValidator';
import { ERROR_MESSAGES } from '../variables/messages';

import categoryRouter from './categories';
import ceramicStylesRouter from './ceramicStyles';
import complectationRouter from './complectation';
import exhibitionRouter from './exhibitions';
import exhibitRouter from './exhibits';
import filesRouter from './files';
import { japaneseExhibitionsRouter, japaneseSocietiesRouter } from './japaneseOrganisations';
import lettersRouter from './letters';
import mapRouter from './maps';
import meibutsuRouter from './meibutsu';
import partnerRouter from './partners';
import potterRouter from './potters';
import searchRouter from './search';
import statisticsRouter from './statistics';
import termRouter from './terms';
import uploadRouter from './uploads';
import userRouter from './users';

const routes = Router();

routes.post('/signin', signInValidator, login);
routes.use(auth); // pass all get requests except of user token checking
routes.use('/ceramic-styles', ceramicStylesRouter);
routes.use('/users', userRouter);
routes.use('/exhibits', exhibitRouter);
routes.use('/exhibitions', exhibitionRouter);
routes.use('/categories', categoryRouter);
routes.use('/statistics', statisticsRouter);
routes.use('/partners', partnerRouter);
routes.use('/potters', potterRouter);
routes.use('/meibutsu', meibutsuRouter);
routes.use('/japanese-exhibitions', japaneseExhibitionsRouter);
routes.use('/japanese-societies', japaneseSocietiesRouter);
routes.use('/search', searchRouter);
routes.use('/maps', mapRouter);
routes.use('/letters', lettersRouter);
routes.use('/files', filesRouter);
routes.use('/complectation', complectationRouter);
routes.use('/terms', termRouter);
routes.use('/uploads', uploadRouter);
routes.all('*splat', (req, res, next) => {
	return next(new NotFoundError(ERROR_MESSAGES.PAGE_NOT_FOUND));
});

export default routes;
