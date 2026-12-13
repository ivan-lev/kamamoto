import { Router } from 'express';
import { ceramicStyle } from '../controllers/ceramicStyles';
import { requireAuth } from '../middlewares/auth';
import { ceramicStyleUpdateValidator, ceramicStyleValidator } from '../middlewares/validators/ceramicStyleValidators';

const categoryRouter = Router();

categoryRouter.get('/', requireAuth, ceramicStyle.getCeramicStyles);
categoryRouter.get('/articles', ceramicStyle.getCeramicStylesArticlesList);
categoryRouter.get('/:style', ceramicStyle.getCeramicStylesArticle);
categoryRouter.post('/', ceramicStyleValidator, ceramicStyle.createCeramicStyle);
categoryRouter.patch('/:name', ceramicStyleUpdateValidator, ceramicStyle.updateCeramicStyle);
categoryRouter.delete('/:name', ceramicStyle.deleteCeramicStyle);

export default categoryRouter;
