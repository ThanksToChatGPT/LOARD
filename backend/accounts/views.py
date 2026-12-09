from rest_framework.generics import RetrieveAPIView
from rest_framework.throttling import AnonRateThrottle
from rest_framework_simplejwt.views import TokenObtainPairView

from .serializers import LoginSerializer, UserSerializer


class LoginThrottle(AnonRateThrottle):
    scope = "login"


class LoginView(TokenObtainPairView):
    serializer_class = LoginSerializer
    throttle_classes = [LoginThrottle]


class MeView(RetrieveAPIView):
    serializer_class = UserSerializer

    def get_object(self):
        return self.request.user


class CurrentSessionView(MeView):
    def delete(self, request):
        from rest_framework.exceptions import ValidationError
        from rest_framework.response import Response
        from rest_framework_simplejwt.exceptions import TokenError
        from rest_framework_simplejwt.tokens import RefreshToken

        value = request.data.get("refresh")
        if not isinstance(value, str) or not value:
            raise ValidationError({"refresh": "Se requiere el token de actualización de la sesión."})
        try:
            token = RefreshToken(value)
            if str(token.get("user_id")) != str(request.user.pk):
                raise TokenError("El token no pertenece a la sesión actual.")
            token.blacklist()
        except (TokenError, TypeError):
            raise ValidationError({"refresh": "Se requiere un token de actualización válido de esta cuenta."})
        return Response(status=204)
