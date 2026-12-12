import { auth } from '@/utils/api/api.auth';
import { categories } from '@/utils/api/api.categories';
import { ceramicStyles } from '@/utils/api/api.ceramicStyles';
import { complectation } from '@/utils/api/api.complectation';
import { exhibitions } from '@/utils/api/api.exhibitions';
import { exhibits } from '@/utils/api/api.exhibits';
import { files } from '@/utils/api/api.files';
import { japaneseOrganisations } from '@/utils/api/api.japaneseOrganisations';
import { letters } from '@/utils/api/api.letters';
import { maps } from '@/utils/api/api.maps';
import { meibutsu } from '@/utils/api/api.meibutsu';
import { partners } from '@/utils/api/api.partners';
import { potters } from '@/utils/api/api.potters';
import { searchApi } from '@/utils/api/api.search';
import { statistics } from '@/utils/api/api.statistics';
import { terms } from '@/utils/api/api.terms';
import { uploads } from '@/utils/api/api.uploads';

export const api = {
	auth,
	categories,
	ceramicStyles,
	complectation,
	exhibitions,
	exhibits,
	letters,
	files,
	maps,
	meibutsu,
	partners,
	potters,
	search: searchApi,
	statistics,
	terms,
	uploads,
	japaneseOrganisations,
};
