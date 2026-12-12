import { Router } from 'express';
import { createJapaneseOrganisations } from '../controllers/japaneseOrganisations';
import { optionalAuth } from '../middlewares/auth';
import { japaneseOrganisationIdValidator, japaneseOrganisationValidator } from '../middlewares/validators/japaneseOrganisationValidator';
import { JapaneseExhibition, JapaneseSociety } from '../models/japaneseOrganisation';

// Выставки и сообщества: один и тот же набор роутов над разными коллекциями
function createJapaneseOrganisationsRouter(section: Parameters<typeof createJapaneseOrganisations>[0]) {
	const japaneseOrganisation = createJapaneseOrganisations(section);
	const router = Router();

	router.get('/', optionalAuth, japaneseOrganisation.getJapaneseOrganisations);
	router.post('/', japaneseOrganisationValidator, japaneseOrganisation.createJapaneseOrganisation);
	router.patch('/:id', japaneseOrganisationIdValidator, japaneseOrganisationValidator, japaneseOrganisation.updateJapaneseOrganisation);
	router.delete('/:id', japaneseOrganisationIdValidator, japaneseOrganisation.deleteJapaneseOrganisation);

	return router;
}

export const japaneseExhibitionsRouter = createJapaneseOrganisationsRouter({
	model: JapaneseExhibition,
	target: 'japanese-exhibitions',
});

export const japaneseSocietiesRouter = createJapaneseOrganisationsRouter({
	model: JapaneseSociety,
	target: 'japanese-societies',
});
