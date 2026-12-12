import type { RootState } from '@/slices/admin/index';
import type { Category } from '@/types/category';
import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import CategoryForm from '@/components/admin/Categories/CategoryForm';
import Modal from '@/components/shared/Modal';
import Preloader from '@/components/shared/Preloader/Preloader';
import Seo from '@/components/visitor/Seo/Seo';
import { clearCategoryForm, setCategories, setCategoryToEdit, setIsExistingCategoryEdited } from '@/slices/admin/categories';
import { api } from '@/utils/api/api';
import { storage } from '@/utils/storage';
import { STORAGE_KEYS } from '@/variables/variables';

export default function Categories() {
	const dispatch = useDispatch();
	const [showPreloader, setShowPreloader] = useState<boolean>(true);
	const [showModal, setShowModal] = useState<boolean>(false);
	const categories = useSelector((state: RootState) => state.categories.categories);

	useEffect(() => {
		const token = storage.get<string>(STORAGE_KEYS.TOKEN);
		if (!token)
			return;

		async function fetchCategories(token: string) {
			try {
				dispatch(setCategories(await api.categories.getCategories(token)));
				setShowPreloader(false);
			}
			catch (error) {
				console.error(error);
			}
		}

		fetchCategories(token);
	}, [dispatch]);

	function openEmptyCategoryForm() {
		dispatch(setIsExistingCategoryEdited(false));
		dispatch(clearCategoryForm());
		setShowModal(true);
	}

	function handleEditCategory(category: Category) {
		dispatch(setIsExistingCategoryEdited(true));
		dispatch(setCategoryToEdit(category));
		setShowModal(true);
	};

	return (
		<>
			<Seo title="Камамото: категории" />

			{ showPreloader
				? (
					<Preloader />
				)
				: (
					<>

						<h1 className="title title--1">Категории</h1>
						<div className="table">
							<div className="table__row">
								<span className="table__cell table__cell--span-3">Заголовок</span>
								<span className="table__cell table__cell--span-4">Имя</span>
								<span className="table__cell table__cell--span-4">Файл предпросмотра</span>
								<span className="table__cell table__cell--centered"></span>
							</div>

							{ categories.map((category) => {
								const { name, title, thumbnail } = category;
								return (
									<div key={ name } className="table__row">
										<span className="table__cell table__cell--span-3">{ title }</span>
										<span className="table__cell table__cell--span-4">{ name }</span>
										<span className="table__cell table__cell--span-4">{ thumbnail }</span>
										<span className="table__cell table__cell--centered">
											<button
												className="table__button table__button--edit"
												onClick={ () => handleEditCategory(category) }
											>
											</button>
										</span>
									</div>
								);
							}) }
						</div>

						<Modal
							showModal={ showModal }
							closeModal={ () => setShowModal(false) }
						>
							<CategoryForm closeModal={ () => setShowModal(false) } />
						</Modal>

						<button className="button admin__create-button" onClick={ openEmptyCategoryForm }>
							Создать
						</button>
					</>
				) }
		</>
	);
}
