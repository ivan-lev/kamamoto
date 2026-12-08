import { configureStore } from '@reduxjs/toolkit';
import categoriesReducer from '@/slices/admin/categories';
import ceramicStylesReducer from '@/slices/admin/ceramicStyles';
import comlectationReducer from '@/slices/admin/complectations';
import dictionaryReducer from '@/slices/admin/dictionary';
import exhibitionsReducer from '@/slices/admin/exhibitions';
import exhibitsReducer from '@/slices/admin/exhibits';
import japaneseOrganisationsReducer from '@/slices/admin/japaneseOrganisations';
import lettersReducer from '@/slices/admin/letters';
import markersReducer from '@/slices/admin/markers';
import meibutsuReducer from '@/slices/admin/meibutsu';
import partnersReducer from '@/slices/admin/partners';
import pottersReducer from '@/slices/admin/potters';
import useReducer from '@/slices/admin/user';

function createAdminStore() {
	return configureStore({
		reducer: {
			categories: categoriesReducer,
			ceramicStyles: ceramicStylesReducer,
			complectations: comlectationReducer,
			dictionary: dictionaryReducer,
			exhibitions: exhibitionsReducer,
			exhibits: exhibitsReducer,
			letters: lettersReducer,
			markers: markersReducer,
			meibutsu: meibutsuReducer,
			partners: partnersReducer,
			potters: pottersReducer,
			user: useReducer,
			japaneseOrganisations: japaneseOrganisationsReducer,
		},
	});
}

let adminStore: ReturnType<typeof createAdminStore> | undefined;

export function getAdminStore() {
	if (!adminStore) {
		adminStore = createAdminStore();
	}

	return adminStore;
}

export type RootState = ReturnType<ReturnType<typeof createAdminStore>['getState']>;
