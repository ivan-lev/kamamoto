import { Router } from 'express';
import { features } from '../controllers/features';
import { requireAuth } from '../middlewares/auth';
import { ceramicStyleValidator } from '../middlewares/validators/ceramicStyleValidators';

const featureRouter = Router();

featureRouter.get('/', requireAuth, features.getFeatures);
featureRouter.get('/features', features.getFeaturesArticlesList);
featureRouter.get('/:feature', features.getFeatureArticle);
featureRouter.post('/', ceramicStyleValidator, features.createFeature);
featureRouter.patch('/:name', features.updateFeature);
featureRouter.delete('/:name', features.deleteFeature);

export default featureRouter;
