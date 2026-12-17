package httpapi
import("net/http/httptest";"testing";"strings")
func TestHealthz(t *testing.T){ r:=httptest.NewRecorder(); New().ServeHTTP(r,httptest.NewRequest("GET","/healthz",nil)); if r.Code!=200 || !strings.Contains(r.Body.String(),`"status":"ok"`) { t.Fatalf("unexpected response: %d %s",r.Code,r.Body.String()) } }
