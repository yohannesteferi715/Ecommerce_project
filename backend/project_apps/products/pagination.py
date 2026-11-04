from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response


class ProductPagination(PageNumberPagination):
    """
    Standard DRF PageNumberPagination for Products catalog.
    - Default page size: 12 products per page.
    - Client can specify page number via query param: `?page=N`.
    - Client can optionally adjust page size via query param: `?page_size=N` (up to max 100).
    - Allows bypassing pagination when `all=true` is requested (used for admin aggregations).
    """
    page_size = 12
    page_size_query_param = 'page_size'
    max_page_size = 100
    page_query_param = 'page'

    def paginate_queryset(self, queryset, request, view=None):
        if request.query_params.get('all') == 'true':
            return None
        return super().paginate_queryset(queryset, request, view)

    def get_paginated_response(self, data):
        return Response({
            'count': self.page.paginator.count,
            'next': self.get_next_link(),
            'previous': self.get_previous_link(),
            'results': data
        })
