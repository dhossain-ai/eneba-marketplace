package main

import (
 "context"
 "log"
 "net/http"
 "os"
 "os/signal"
 "time"

 "keydistrict/backend/internal/httpapi"
)
func main() {
 port := os.Getenv("PORT"); if port == "" { port = "8080" }
 srv := &http.Server{Addr:":"+port, Handler:httpapi.New(), ReadHeaderTimeout:5*time.Second}
 done:=make(chan os.Signal,1); signal.Notify(done,os.Interrupt)
 go func(){ <-done; ctx,cancel:=context.WithTimeout(context.Background(),10*time.Second); defer cancel(); _=srv.Shutdown(ctx) }()
 log.Printf("API listening on :%s",port)
 if err:=srv.ListenAndServe(); err!=nil && err!=http.ErrServerClosed { log.Fatal(err) }
}
