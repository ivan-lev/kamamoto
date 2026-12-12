import { Router } from 'express';
import { potter } from '../controllers/potters';
import { requireAuth } from '../middlewares/auth';
import { potterIdValidator, potterValidator } from '../middlewares/validators/potterValidator';

const potterRouter = Router();

potterRouter.get('/', requireAuth, potter.getPotters);
potterRouter.post('/', potterValidator, potter.createPotter);
potterRouter.get('/lnt', potter.getLNTPotters);
potterRouter.get('/:id', potterIdValidator, potter.getPotterArticle);
potterRouter.delete('/:id', potterIdValidator, potter.deletePotter);
potterRouter.patch('/:id', potterIdValidator, potter.updatePotter);

export default potterRouter;
